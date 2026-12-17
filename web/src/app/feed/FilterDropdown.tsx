"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import styles from "./FilterDropdown.module.css";
import { ChevronDownIcon } from "../components/Icons";

interface FilterDropdownProps {
    options: string[];
    selectedValue: string | null;
    onSelect: (value: string | null) => void;
    placeholder: string;
    icon: ReactNode;
    allLabel: string;
    rightAction?: ReactNode;
    homeSearch?: boolean;
}

export default function FilterDropdown({
    options, selectedValue, onSelect, placeholder, icon, allLabel, rightAction, homeSearch
}: FilterDropdownProps) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState("");
    const container = useRef<HTMLDivElement>(null);
    const trigger = useRef<HTMLButtonElement>(null);
    const input = useRef<HTMLInputElement>(null);
    const panelId = useId();

    useEffect(() => {
        if (!homeSearch) return;
        const search = () => {
            setQuery("");
            setOpen(true);
            container.current?.scrollIntoView({ block: "nearest" });
            input.current?.focus();
        };
        window.addEventListener("fashigram:search-style", search);
        return () => window.removeEventListener("fashigram:search-style", search);
    }, [homeSearch]);

    useEffect(() => {
        if (!open) return;
        input.current?.focus();
        function closeOutside(event: Event) {
            if (!container.current?.contains(event.target as Node)) setOpen(false);
        }
        document.addEventListener("pointerdown", closeOutside);
        document.addEventListener("focusin", closeOutside);
        return () => {
            document.removeEventListener("pointerdown", closeOutside);
            document.removeEventListener("focusin", closeOutside);
        };
    }, [open]);

    function close() {
        setOpen(false);
        trigger.current?.focus();
    }

    const term = query.trim().toLowerCase();
    const matches = options.filter(option => option.toLowerCase().includes(term));
    const choices = allLabel.toLowerCase().includes(term) ? [null, ...matches] : matches;

    return (
        <div ref={container} className={styles.container} onKeyDown={event => {
            if (!open) return;
            if (event.key === "Escape") {
                event.preventDefault();
                close();
            } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                const controls = Array.from(container.current!.querySelectorAll<HTMLElement>("input, [data-choice]"));
                const next = controls.indexOf(event.target as HTMLElement) + (event.key === "ArrowDown" ? 1 : -1);
                event.preventDefault();
                controls[Math.max(0, Math.min(next, controls.length - 1))]?.focus();
            }
        }}>
            <div className={styles.field}>
                <button ref={trigger} type="button" aria-expanded={open} aria-controls={open ? panelId : undefined}
                    className={styles.trigger} title={selectedValue || allLabel}
                    onClick={() => { setQuery(""); setOpen(!open); }}>
                    <span className={styles.icon} aria-hidden="true">{icon}</span>
                    <span className={styles.value}>{selectedValue || allLabel}</span>
                    {!rightAction && <span className={styles.icon} aria-hidden="true"><ChevronDownIcon /></span>}
                </button>
                {rightAction}
            </div>
            {open && (
                <div id={panelId} className={styles.panel}>
                    <input ref={input} className={styles.input} value={query} type="search"
                        aria-label={placeholder} placeholder={placeholder}
                        onChange={event => setQuery(event.target.value)}
                        onKeyDown={event => {
                            if (event.key === "Enter" && choices.length && !event.nativeEvent.isComposing) {
                                event.preventDefault();
                                onSelect(choices[0]);
                                close();
                            }
                        }} />
                    <div className={styles.options}>
                        {choices.map(value => (
                            <button type="button" data-choice key={value ?? "all"} className={styles.choice}
                                aria-pressed={value === selectedValue} onClick={() => { onSelect(value); close(); }}>
                                {value ?? allLabel}
                                {value === selectedValue && <span aria-hidden="true">✓</span>}
                            </button>
                        ))}
                        {!choices.length && <p className={styles.noResults} role="status">No matches found</p>}
                    </div>
                </div>
            )}
        </div>
    );
}
