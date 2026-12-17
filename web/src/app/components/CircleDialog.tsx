"use client";

import { useEffect, useId, useRef, type ReactNode } from 'react';
import styles from './CreateCircleModal.module.css';

interface CircleDialogProps {
    title: string;
    onClose: () => void;
    children: ReactNode;
}

export default function CircleDialog({ title, children, onClose }: CircleDialogProps) {
    const titleId = useId();
    const ref = useRef<HTMLDialogElement>(null);
    useEffect(() => {
        const dialog = ref.current!;
        dialog.showModal();
        return () => dialog.close();
    }, []);

    return (
        <dialog
            ref={ref}
            aria-labelledby={titleId}
            className={styles.modal}
            onCancel={event => { event.preventDefault(); onClose(); }}
            onClick={event => { if (event.target === event.currentTarget) onClose(); }}
        >
            <div className={styles.content}>
                <div className={styles.header}>
                    <h2 id={titleId}>{title}</h2>
                    <button type="button" className={styles.closeButton} onClick={onClose} aria-label="Close">×</button>
                </div>
                {children}
            </div>
        </dialog>
    );
}
