import type { UploadedPhoto } from '@/hooks/useSupabaseUpload';
import type { Credits } from '../credits/model';

// A reload checkpoint for this tab only. The server still verifies membership,
// ownership, visibility and the publication key on every write.
const storageKey = 'fg:create:v1';
const ttl = 12 * 60 * 60 * 1000;
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;

export type DraftPhoto = {
    id: string;
    description?: string;
    uploaded?: UploadedPhoto;
};

export type Draft = {
    photos: DraftPhoto[];
    style: string;
    substyle: string;
    country: string;
    caption: string;
    credits: Credits;
    publication?: { id: string; createdAt: string };
};

// Only the completed public object may be reused. Reject credentials, signed
// URLs, private object paths and unrelated origins, including on restore.
function safeImage(owner: string, image: UploadedPhoto) {
    if (typeof image.url !== 'string' || typeof image.path !== 'string' ||
        !image.path.startsWith(owner + '/') || !/^[\w./-]+$/.test(image.path) || image.path.includes('..')) return false;
    const url = new URL(image.url);
    if (url.username || url.password || url.search || url.hash) return false;
    const local = ['127.0.0.1', 'localhost'].includes(location.hostname);
    if (local && url.origin === location.origin && url.pathname.startsWith('/api/preview/')) return true;
    return (url.origin === 'https://wrxxqwmljysyxgrnlclo.supabase.co' ||
        (local && url.origin === 'http://127.0.0.1:3273')) &&
        url.pathname === '/storage/v1/object/public/fashigram-post-images/' + image.path;
}

export function discardDraft() {
    try { sessionStorage.removeItem(storageKey); } catch { /* Storage blocked by the browser. */ }
}

// Called only after a successful session check. A network interruption is
// different from a confirmed sign-out and should leave this checkpoint intact.
export function reconcileDraft(owner?: string) {
    try {
        const raw = sessionStorage.getItem(storageKey);
        if (!raw) return;
        const entry = JSON.parse(raw);
        if (!owner || entry.owner !== owner || !(entry.expiresAt > Date.now())) discardDraft();
    } catch { discardDraft(); }
}

export function loadDraft(owner: string): Draft | null {
    try {
        const raw = sessionStorage.getItem(storageKey);
        if (!raw) return null;
        const entry = JSON.parse(raw);
        if (entry.owner !== owner || !(entry.expiresAt > Date.now())) return null;
        const value: Draft = entry.value;
        const { photos, style, substyle, country, caption, credits, publication } = value;
        if (![style, substyle, country, caption].every(v => typeof v === 'string') ||
            !Array.isArray(photos) || photos.length > 3 ||
            new Set(photos.map(p => p.id)).size !== photos.length ||
            !photos.every(p => uuid.test(p.id) && (p.description === undefined || typeof p.description === 'string') &&
                (!p.uploaded || safeImage(owner, p.uploaded))) ||
            !Array.isArray(credits.pieces) || credits.pieces.length > 60 ||
            (credits.coord !== null && (typeof credits.coord.title !== 'string' || typeof credits.coord.ref !== 'string')) ||
            !credits.pieces.every(piece => [piece.label, piece.name, piece.category, piece.ref].every(v => typeof v === 'string') &&
                Array.isArray(piece.pins) && piece.pins.every(pin => Number.isInteger(pin.photo) &&
                    pin.photo >= 0 && pin.photo < photos.length &&
                    [pin.x, pin.y, pin.dx, pin.dy].every(n => Number.isFinite(n) && n >= 0 && n <= 1))) ||
            (publication && (!uuid.test(publication.id) || !Number.isFinite(Date.parse(publication.createdAt))))) return null;
        return value;
    } catch { return null; }
}

export function saveDraft(owner: string, value: Draft) {
    try {
        if (!value.photos.length && !value.caption && !value.style && !value.country) {
            sessionStorage.removeItem(storageKey);
            return true;
        }
        const photos = value.photos.map(({ id, description, uploaded }) => {
            if (uploaded && !safeImage(owner, uploaded)) throw Error('Unsupported upload receipt');
            return { id, description, uploaded: uploaded && { path: uploaded.path, url: uploaded.url } };
        });
        sessionStorage.setItem(storageKey, JSON.stringify({
            owner, expiresAt: Date.now() + ttl, value: { ...value, photos }
        }));
        return true;
    } catch {
        // Never offer a stale version after storage quota or validation failure.
        discardDraft();
        return false;
    }
}
