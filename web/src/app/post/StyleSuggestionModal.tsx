"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./StyleSuggestionModal.module.css";
import StyleTree from "../components/StyleTree";
import type { StyleBranch } from "../data/styleVotes";

interface StyleSuggestionModalProps {
    existing: StyleBranch[];
    scope?: string;
    onSelect: (style: string, substyle: string | null) => void;
    onClose: () => void;
}

export default function StyleSuggestionModal({ existing, scope, onSelect, onClose }: StyleSuggestionModalProps) {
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

    return (
        <dialog ref={dialog} className={styles.modal} aria-labelledby="suggest-title" onCancel={onClose}
            onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
            <div className={styles.header}>
                <h2 id="suggest-title" className={styles.title}>
                    {scope ? `Add a substyle for ${scope}` : "Suggest a Style"}
                </h2>
                <button type="button" aria-label="Close suggestions" className={styles.closeButton} onClick={onClose}>×</button>
            </div>
            <div className={styles.searchSection}>
                <input className={styles.searchInput} type="search" aria-label={scope ? `Search ${scope} substyles` : "Find a suggested style"}
                    onKeyDown={event => {
                        // A populated search field normally consumes the first Escape.
                        if (event.key === "Escape") {
                            event.preventDefault();
                            onClose();
                        }
                    }}
                    placeholder={scope ? "Search substyles" : "Search styles & substyles"}
                    value={search} onChange={e => setSearch(e.target.value)} />
            </div>
            <div key={search} className={styles.list}>
                <StyleTree mode="suggest" existing={existing} scope={scope} query={search} onSelect={onSelect} />
            </div>
        </dialog>
    );
}
