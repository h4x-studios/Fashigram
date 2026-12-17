"use client";

import { useEffect, useRef, useState } from "react";
import LookImage from "../feed/LookImage";
import { StackIcon } from "../components/Icons";
import styles from "./Gallery.module.css";

type GalleryProps = {
    images: string[];
    onPhoto?: (index:number)=>void;
    overlay?: React.ReactNode;
    left?: React.ReactNode;
    right?: React.ReactNode;
    descriptions?: string[];
    style: string;
    username: string;
};

export default function Gallery({ images, descriptions, style, username, onPhoto, overlay, left, right }: GalleryProps) {
    const [index, setIndex] = useState(0);
    const [dimensions,setDimensions]=useState<{src:string;ratio:number}>();
    const [expanded, setExpanded] = useState(false);
    const dialog = useRef<HTMLDialogElement>(null);
    const opener = useRef<HTMLButtonElement>(null);
    const start = useRef<{x:number; y:number} | null>(null);
    const multiple = images.length > 1;
    const description = descriptions?.[index] || `${style} look by @${username}, photo ${index + 1} of ${images.length}`;

    useEffect(() => {
        if (!expanded) return;
        const modal = dialog.current;
        const previous = document.body.style.overflow;
        const button = opener.current;
        modal?.showModal();
        document.body.style.overflow = "hidden";
        return () => {
            modal?.close();
            document.body.style.overflow = previous;
            button?.focus({ preventScroll: true });
        };
    }, [expanded]);

    function move(step: number) {
        const next=(index+step+images.length)%images.length;
        setIndex(next);
        onPhoto?.(next);
    }

    if (!images.length) return <p>Photo unavailable</p>;
    return (
        <section className={styles.gallery} aria-label="Look photos">
            <div className={styles.photo} onLoadCapture={event=>{
                const image=event.target;
                if (image instanceof HTMLImageElement && image.naturalHeight) {
                    setDimensions({src:images[index],ratio:image.naturalWidth/image.naturalHeight});
                }
            }}>
            <button ref={opener} className={styles.frame} type="button"
                aria-label={`View ${style} photo ${index + 1} of ${images.length} full screen`}
                onClick={() => setExpanded(true)}>
                <LookImage src={images[index]} fit="contain" alt={description}
                    sizes="(min-width: 520px) 490px, 94vw" eager />
                <span className={styles.count}><StackIcon /> {index + 1} / {images.length}</span>
            </button>
            {overlay && dimensions?.src===images[index] && dimensions && <div className={styles.overlay}>
                <div style={{aspectRatio:dimensions.ratio,width:'min(100cqw, '+100*dimensions.ratio+'cqh)'}}>{overlay}</div>
            </div>}
            </div>
            {(multiple || left || right) && <div className={styles.tools}>
                {left}
            {multiple && <div className={styles.rail}>
                {images.map((src, i) => (
                    <button type="button" key={i} aria-label={`Show photo ${i + 1}`} aria-pressed={i === index}
                        onClick={() => { setIndex(i); onPhoto?.(i); }}>
                        <LookImage src={src} alt="" sizes="(max-width: 390px) 44px, 48px" eager
                            placeholder={<span aria-hidden="true" className={styles.placeholder}>
                                <StackIcon /> {i + 1}
                            </span>} />
                    </button>
                ))}
            </div>}
                {right && <div className={styles.edit}>{right}</div>}
            </div>}
            {expanded && <dialog ref={dialog} aria-label="Full-screen look" className={styles.modal}
                onCancel={() => setExpanded(false)}
                onKeyDown={e => {
                    if (e.key === "ArrowLeft") move(-1);
                    if (e.key === "ArrowRight") move(1);
                }}>
                <button type="button" className={styles.close} aria-label="Close full-screen image"
                    onClick={() => setExpanded(false)}>×</button>
                <div className={styles.stage}
                    onTouchStart={e => {
                        const point = e.touches[0];
                        start.current = e.touches.length === 1 ? {x: point.clientX, y: point.clientY} : null;
                    }}
                    onTouchCancel={() => { start.current = null; }}
                    onTouchEnd={e => {
                        const point = e.changedTouches[0];
                        if (!start.current || !point) return;
                        const dx = point.clientX - start.current.x;
                        const dy = point.clientY - start.current.y;
                        if (Math.abs(dx) > Math.max(45, Math.abs(dy) * 1.5)) move(dx > 0 ? -1 : 1);
                        start.current = null;
                    }}>
                    <LookImage src={images[index]} sizes="100vw" fit="contain" alt={description} eager />
                </div>
                <div className={styles.steps}>
                    {multiple && <button type="button" onClick={() => move(-1)}>← Previous</button>}
                    <span aria-live="polite">{index + 1} / {images.length}</span>
                    {multiple && <button type="button" onClick={() => move(1)}>Next →</button>}
                </div>
            </dialog>}
        </section>
    );
}
