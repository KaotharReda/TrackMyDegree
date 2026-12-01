import express, { Request, Response, NextFunction } from 'express';
import { verifyToken, isOrgIdValid, isTokenExpired } from '@Util/JWT_Util';
import profilePictureController from '@controllers/appUserController/profilePictureController';
import sharp from 'sharp';

const router = express.Router();
const maxSize = 2 * 1024 * 1024;
const types = ['image/jpeg', 'image/png', 'image/webp'];

// Never trust a user ID supplied by the browser.
function authenticate(req: Request, res: Response, next: NextFunction): void {
    try {
        const token = req.cookies?.access_token;
        if (!token) { res.sendStatus(401); return; }
        const { userId, orgId, exp } = verifyToken(token);
        if (typeof userId !== 'string' || !userId || !exp ||
            isTokenExpired(exp) || !isOrgIdValid(orgId)) {
            res.sendStatus(401); return;
        }
        res.locals.profileUserId = userId;
        next();
    } catch {
        res.sendStatus(401);
    }
}
//localhost for now
function checkOrigin(req: Request, res: Response, next: NextFunction): void {
    try {
        const origin = new URL(process.env.CLIENT || 'http://localhost:3000').origin;
        if (req.get('Origin') !== origin) { res.sendStatus(403); return; }
        next();
    } catch { res.sendStatus(500); }
}

router.get('/', authenticate, async (_req, res, next) => {
    try {
        const picture = await profilePictureController.getProfilePicture(res.locals.profileUserId);
        if (!picture) { res.sendStatus(404); return; }
        res.set('Cache-Control', 'private, no-store');
        res.set('X-Content-Type-Options', 'nosniff');
        res.type(picture.mime_type).send(picture.image_data);
    } catch (error) { next(error); }
});

router.put('/', authenticate, checkOrigin,
    express.raw({ type: types, limit: maxSize }),
    async (req, res, next) => {
        if (!Buffer.isBuffer(req.body) || !req.body.length) {
            res.status(415).json({ message: 'Choose a JPEG, PNG or WebP image.' }); return;
        }
        let image: Buffer;
        try {
            const source = sharp(req.body, { limitInputPixels: 16000000 });
            const metadata = await source.metadata();
            if (!['jpeg', 'png', 'webp'].includes(metadata.format || '')) {
                res.status(415).json({ message: 'Unsupported image format.' }); return;
            }
            image = await source.rotate().resize(512, 512, {
                fit: 'cover', withoutEnlargement: true,
            }).webp({ quality: 85 }).toBuffer();
        } catch {
            res.status(400).json({ message: 'Invalid or oversized image.' }); return;
        }
        if (image.length > maxSize) { res.sendStatus(413); return; }
        try {
            await profilePictureController.saveProfilePicture(res.locals.profileUserId, image, 'image/webp');
            res.set('Cache-Control', 'private, no-store');
            res.type('image/webp').send(image);
        } catch (error) { next(error); }
    },
);

router.delete('/', authenticate, checkOrigin, async (_req, res, next) => {
    try {
        await profilePictureController.deleteProfilePicture(res.locals.profileUserId);
        res.sendStatus(204);
    } catch (error) { next(error); }
});

export default router;