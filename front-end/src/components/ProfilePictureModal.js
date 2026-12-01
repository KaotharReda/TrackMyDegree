import React, { useEffect, useRef, useState } from 'react';
import { Camera, X } from 'react-feather';
import '../css/ProfilePictureModal.css';

const endpoint = `${process.env.REACT_APP_SERVER}/appUser/profile-picture`;
const allowed = ['image/jpeg', 'image/png', 'image/webp'];
const maxSize = 2 * 1024 * 1024;

function readImage(blob) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
    });
}

export default function ProfilePictureModal({ initials }) {
    const [picture, setPicture] = useState(null);
    const [file, setFile] = useState(null);
    const [preview, setPreview] = useState(null);
    const [open, setOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const dialog = useRef(null);
    const input = useRef(null);
    const avatar = useRef(null);

    useEffect(() => {
        const abort = new AbortController();
        async function load() {
            try {
                const response = await fetch(endpoint, {
                    credentials: 'include', signal: abort.signal, cache: 'no-store',
                });
                if (response.status === 404) return;
                if (!response.ok) throw new Error(`Could not load picture (${response.status}).`);
                const url = await readImage(await response.blob());
                if (!abort.signal.aborted) setPicture(url);
            } catch (e) {
                if (!abort.signal.aborted) setError(e.message);
            } finally {
                if (!abort.signal.aborted) setLoading(false);
            }
        }
        load();
        return () => abort.abort();
    }, []);

    useEffect(() => {
        if (!file) { setPreview(null); return; }
        const url = URL.createObjectURL(file);
        setPreview(url);
        return () => URL.revokeObjectURL(url);
    }, [file]);

    useEffect(() => {
        const node = dialog.current;
        if (open && !node.open) node.showModal();
        if (!open && node.open) { node.close(); avatar.current?.focus(); }
    }, [open]);

    function close() {
        if (busy) return;
        setFile(null);
        setError('');
        setOpen(false);
    }

    function selectFile(event) {
        const selected = event.target.files?.[0];
        event.target.value = '';
        if (!selected) return;
        if (!allowed.includes(selected.type) || selected.size > maxSize || !selected.size) {
            setError('Select a JPEG, PNG or WebP image under 2 MB.'); return;
        }
        setError('');
        setFile(selected);
    }

    async function save() {
        if (!file || busy) return;
        setBusy(true); setError('');
        try {
            const response = await fetch(endpoint, {
                method: 'PUT', credentials: 'include',
                headers: { 'Content-Type': file.type }, body: file,
            });
            if (!response.ok) throw new Error(`Could not save picture (${response.status}).`);
            setPicture(await readImage(await response.blob()));
            setFile(null); setOpen(false);
        } catch (e) { setError(e.message); }
        finally { setBusy(false); }
    }

    async function remove() {
        if (busy) return;
        if (!window.confirm('Remove your profile picture?')) return;
        setBusy(true); setError('');
        try {
            const response = await fetch(endpoint, { method: 'DELETE', credentials: 'include' });
            if (!response.ok) throw new Error(`Could not remove picture (${response.status}).`);
            setPicture(null); setFile(null); setOpen(false);
        } catch (e) { setError(e.message); }
        finally { setBusy(false); }
    }

    const image = preview || picture;
    return (
        <>
            <button ref={avatar} type="button" className="ud-avatar"
                    aria-label="Manage profile picture" aria-haspopup="dialog"
                    disabled={loading} onClick={() => setOpen(true)}>
                {picture ? <img src={picture} alt="Your profile" /> : initials}
                <span className="ud-avatar-camera" aria-hidden="true"><Camera size={14} /></span>
            </button>
            <dialog ref={dialog} className="pp-modal" aria-label="Profile picture"
                    onCancel={(event) => { event.preventDefault(); close(); }}
                    onClick={(event) => { if (event.target === dialog.current) close(); }}>
                <div className="pp-content">
                    <div className="pp-heading"><h2>Profile picture</h2>
                        <button type="button" className="pp-close" disabled={busy} onClick={close} aria-label="Close"><X size={22} /></button>
                    </div>
                    <div className="pp-preview">{image ? <img src={image} alt="Profile preview" /> : initials}</div>
                    <p>{file ? 'Preview your new picture before saving.' : 'Personalize your student profile.'}</p>
                    <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={selectFile} />
                    <button type="button" className="pp-primary" disabled={busy} onClick={() => input.current.click()}>
                        {file ? 'Choose another picture' : picture ? 'Change picture' : 'Add profile picture'}
                    </button>
                    {file && <button type="button" className="pp-primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save picture'}</button>}
                    {picture && !file && <button type="button" className="pp-danger" disabled={busy} onClick={remove}>{busy ? 'Removing…' : 'Remove picture'}</button>}
                    <button type="button" className="pp-secondary" disabled={busy} onClick={close}>Cancel</button>
                    {error && <p role="alert" className="pp-error">{error}</p>}
                    <small>JPG, PNG or WebP · Maximum 2 MB</small>
                </div>
            </dialog>
        </>
    );
}
