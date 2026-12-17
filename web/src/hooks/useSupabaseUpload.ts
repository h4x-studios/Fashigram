import { useState } from 'react';

export const photoTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
export type UploadedPhoto = { url: string; path: string };

interface UploadResult {
    url: string | null;
    path: string | null;
    error: string | null;
    isUploading: boolean;
    uploadFile: (file: File, onFailure?: (message: string) => void) => Promise<UploadedPhoto | null>;
}

export function photoError(file: File): string | null {
    if (!photoTypes.includes(file.type)) return 'Choose a JPEG, PNG, WebP or GIF.';
    if (!file.size) return 'This file is empty. Choose another photo.';
    if (file.size > 10 * 1024 * 1024) return 'Choose a photo up to 10 MB.';
    return null;
}

export const useSupabaseUpload = (bucketName: string = 'post-images'): UploadResult => {
    const [isUploading, setIsUploading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [url, setUrl] = useState<string | null>(null);
    const [path, setPath] = useState<string | null>(null);

    const uploadFile: UploadResult['uploadFile'] = async (file, onFailure) => {
        // Report this particular file immediately, before starting the next one.
        function fail(message: string) {
            setError(message);
            onFailure?.(message);
            return null;
        }

        const validationError = photoError(file);
        if (validationError) return fail(validationError);
        if (bucketName !== 'post-images') return fail('This upload destination is unavailable.');

        setIsUploading(true);
        setError(null);
        try {
            const response = await fetch('/api/upload', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ type: file.type }),
            });
            if (response.status === 401 || response.status === 403) {
                return fail('Your sign-in expired. Sign in again to add photos.');
            }
            if (response.status === 415) return fail('Choose a JPEG, PNG, WebP or GIF.');
            if (!response.ok) return fail('Could not start this upload. Try again.');

            const { path: filePath, url: publicUrl, signedUrl } = await response.json();
            if (!filePath || !publicUrl || !signedUrl) return fail('Could not start this upload. Try again.');
            const upload = await fetch(signedUrl, {
                method: 'PUT',
                headers: { 'Content-Type': file.type },
                body: file,
            });
            if (!upload.ok) return fail('Photo upload failed. Try again.');

            setUrl(publicUrl);
            setPath(filePath);
            return { url: publicUrl, path: filePath };
        } catch {
            return fail('Upload interrupted. Check your connection and try again.');
        } finally {
            setIsUploading(false);
        }
    };

    return { url, path, error, isUploading, uploadFile };
};
