"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./StyleSuggestionModal.module.css";
import { STYLES } from "../data/styles";

interface StyleSuggestionModalProps {
    existingStyles: string[];
    onSelect: (style: string) => void;
    onClose: () => void;
}

export default function StyleSuggestionModal({ existingStyles, onSelect, onClose }: StyleSuggestionModalProps) {
    const [search, setSearch] = useState("");
    const dialog = useRef<HTMLDialogElement>(null);

    useEffect(() => {
        const element = dialog.current;
        const trigger = document.activeElement;
        element?.showModal();
        element?.querySelector("input")?.focus();
        return () => {
            element?.close();
            if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
        };
    }, []);

    const filteredStyles = STYLES
        .filter(s => !existingStyles.includes(s))
        .filter(s => s.toLowerCase().includes(search.trim().toLowerCase()));

    return (
        <dialog ref={dialog} className={styles.modal} aria-labelledby="suggest-title" onCancel={onClose}
            onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
            <div className={styles.header}>
                <h2 id="suggest-title" className={styles.title}>Suggest a Style</h2>
                <button type="button" aria-label="Close suggestions" className={styles.closeButton} onClick={onClose}>×</button>
            </div>
            <div className={styles.searchSection}>
                <input className={styles.searchInput} type="search" aria-label="Find a suggested style"
                    onKeyDown={event => {
                        // A populated search field normally consumes the first Escape.
                        if (event.key === "Escape") {
                            event.preventDefault();
                            onClose();
                        }
                    }}
                    placeholder="Search styles..." value={search} onChange={e => setSearch(e.target.value)} />
            </div>
            <div className={styles.list}>
                {!filteredStyles.length && <p role="status" className={styles.empty}>No matching styles found</p>}
                {filteredStyles.map(s => (
                    <button type="button" key={s} className={styles.option} onClick={() => onSelect(s)}>
                        {s}<span aria-hidden="true">+</span>
                    </button>
                ))}
            </div>
        </dialog>
    );
}
