"use client";

import Image from 'next/image';
import { useState, type ReactNode } from 'react';

interface Props {
    src?: string;
    alt: string;
    sizes: string;
    fit?: 'cover' | 'contain' | 'scale-down';
    eager?: boolean;
    placeholder?: ReactNode;
}

// Reserve the parent frame. Only public storage images and local static files
// go through the responsive optimizer. Fall back to the original on failure.
export default function LookImage({ src, alt, sizes, fit = 'cover', eager, placeholder }: Props) {
    const [fallback, setFallback] = useState<string>();
    const [broken, setBroken] = useState<string>();
    const [loaded, setLoaded] = useState<string>();
    if (!src || broken === src) {
        if (placeholder) return placeholder;
        return <span className="missing-photo" role="img" aria-label={alt || "Image unavailable"}>Photo unavailable</span>;
    }
    const optimize = fallback !== src && (
        src.startsWith('https://wrxxqwmljysyxgrnlclo.supabase.co/storage/v1/object/public/fashigram-post-images/') ||
        /^\/(?!\/|api\/)/.test(src)
    );
    return <>
        <Image fill sizes={sizes} unoptimized={!optimize} alt={alt} src={src}
            loading={eager ? 'eager' : 'lazy'} style={{ objectFit: fit }}
            onLoad={placeholder ? () => setLoaded(src) : undefined}
            onError={() => optimize ? setFallback(src) : setBroken(src)} />
        {loaded !== src && placeholder}
    </>;
}
