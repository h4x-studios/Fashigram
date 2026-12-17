import { useState } from 'react';

interface UploadResult {
    url: string | null;
    path: string | null;
    error: string | null;
    isUploading: boolean;
    uploadFile: (file: File) => Promise<{ url: string; path: string } | null>;
}

export const useSupabaseUpload = (bucketName: string = 'post-images'): UploadResult => {
    const [isUploading, setIsUploading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [url, setUrl] = useState<string | null>(null);
    const [path, setPath] = useState<string | null>(null);

    const uploadFile = async (file: File): Promise<{ url: string; path: string } | null> => {
        setIsUploading(true);
        setError(null);

        try {
            if (bucketName !== 'post-images' || file.size > 10 * 1024 * 1024)
                throw Error('Choose a photo under 10 MB.');
            const res = await fetch('/api/upload', {method:'POST', headers:{'Content-Type':'application/json'},
                body:JSON.stringify({type:file.type})});
            if (!res.ok) throw Error('Sign in and choose a JPEG, WebP, GIF or PNG photo.');
            const {path:filePath,url:publicUrl,signedUrl} = await res.json();
            const upload = await fetch(signedUrl, {method:'PUT',headers:{'Content-Type':file.type},body:file});
            if (!upload.ok) throw Error('Upload failed.');
            setUrl(publicUrl);
            setPath(filePath);
            return { url: publicUrl, path: filePath };
        } catch (err: unknown) {
            console.error('Upload error:', err);
            setError(err instanceof Error ? err.message : 'Error uploading file');
            return null;
        } finally {
            setIsUploading(false);
        }
    };

    return { url, path, error, isUploading, uploadFile };
};
