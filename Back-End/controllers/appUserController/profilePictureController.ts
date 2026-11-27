import Database from '@controllers/DBController/DBController';
import * as Sentry from '@sentry/node';


async function getProfilePicture(userId: string) {
    const conn = await Database.getConnection();

    if (!conn) {
        throw new Error('Database connection unavailable.');
    }

    try {
        const result = await conn
            .request()
            .input('user_id', Database.msSQL.VarChar, userId)
            .query(`
                    SELECT image_data, mime_type
                    FROM dbo.ProfilePicture
                    WHERE user_id = @user_id
            `);

        return result.recordset[0] || null;
    } catch (error) {
        Sentry.captureException(error);
        throw error;
    } finally {
        await conn.close();
    }
}

// Add or replace profile picture
async function saveProfilePicture( userId: string, imageData: Buffer, mimeType: string,): Promise<void> {
    const conn = await Database.getConnection();
    if (!conn) {
        throw new Error('Database connection unavailable.');
    }
    try {
        await conn
            .request()
            .input('user_id', Database.msSQL.VarChar, userId)
            .input('image_data', Database.msSQL.VarBinary(Database.msSQL.MAX), imageData,)
            .input('mime_type', Database.msSQL.VarChar, mimeType)
            .query(`MERGE dbo.ProfilePicture WITH (HOLDLOCK) AS target
                    USING (SELECT @user_id AS user_id) AS source
                    ON target.user_id = source.user_id

                    WHEN MATCHED THEN
                    UPDATE SET
                        image_data = @image_data,
                        mime_type = @mime_type,
                        updated_at = SYSUTCDATETIME()

                    WHEN NOT MATCHED THEN
                    INSERT (user_id, image_data, mime_type)
                    VALUES (@user_id, @image_data, @mime_type);
            `);
    } catch (error) {
        Sentry.captureException(error);
        throw error;
    } finally {
        await conn.close();
    }
}


async function deleteProfilePicture( userId: string,): Promise<void> {
    const conn = await Database.getConnection();
    if (!conn) {
        throw new Error('Database connection unavailable.');
    }
    try {
        await conn
            .request()
            .input('user_id', Database.msSQL.VarChar, userId)
            .query(`
                DELETE FROM dbo.ProfilePicture
                WHERE user_id = @user_id
            `);
    } catch (error) {
        Sentry.captureException(error);
        throw error;
    } finally {
        await conn.close();
    }
}

const profilePictureController = {
    getProfilePicture,
    saveProfilePicture,
    deleteProfilePicture,
};

export default profilePictureController;