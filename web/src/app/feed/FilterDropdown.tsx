"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import styles from "./FilterDropdown.module.css";
import { ChevronDownIcon } from "../components/Icons";
import StyleTree from "../components/StyleTree";

interface FilterDropdownProps {
    options?: string[];
    selectedValue: string | null;
    selectedSubstyle?: string | null;
    onSelect: (value: string | null, substyle: string | null) => void;
    placeholder: string;
    icon: ReactNode;
    allLabel: string;
    rightAction?: ReactNode;
    homeSearch?: boolean;
}

export default function FilterDropdown({
    options, selectedValue, selectedSubstyle = null, onSelect, placeholder, icon, allLabel, rightAction, homeSearch
}: FilterDropdownProps) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState("");
    const container = useRef<HTMLDivElement>(null);
    const trigger = useRef<HTMLButtonElement>(null);
    const input = useRef<HTMLInputElement>(null);
    const panel = useRef<HTMLDivElement>(null);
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
        // The desktop filters are sticky, so the page can't scroll to reveal
        // the last children of a branch that extends below the viewport.
        function positionPanel() {
            if (!container.current || !panel.current) return;
            const { top, bottom } = container.current.getBoundingClientRect();
            const below = window.innerHeight - bottom;
            const above = below < 350 && top > below;
            panel.current.dataset.above = String(above);
            panel.current.style.setProperty("--space", `${above ? top : below}px`);
        }
        positionPanel();
        input.current?.focus();
        function closeOutside(event: Event) {
            if (!container.current?.contains(event.target as Node)) setOpen(false);
        }
        document.addEventListener("pointerdown", closeOutside);
        document.addEventListener("focusin", closeOutside);
        window.addEventListener("resize", positionPanel);
        return () => {
            document.removeEventListener("pointerdown", closeOutside);
            document.removeEventListener("focusin", closeOutside);
            window.removeEventListener("resize", positionPanel);
        };
    }, [open]);

    function close() {
        setOpen(false);
        trigger.current?.focus();
    }

    function select(value: string | null, substyle: string | null = null) {
        onSelect(value, substyle);
        close();
    }

    const term = query.trim().toLowerCase();
    const matches = options?.filter(option => option.toLowerCase().includes(term)) ?? [];
    const showAll = allLabel.toLowerCase().includes(term);
    const choices = showAll ? [null, ...matches] : matches;
    const label = !homeSearch && selectedSubstyle ? `${selectedValue} · ${selectedSubstyle}` : selectedValue || allLabel;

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
                    className={styles.trigger} title={label}
                    onClick={() => { setQuery(""); setOpen(!open); }}>
                    <span className={styles.icon} aria-hidden="true">{icon}</span>
                    <span className={styles.value}>{label}</span>
                    {!rightAction && <span className={styles.icon} aria-hidden="true"><ChevronDownIcon /></span>}
                </button>
                {rightAction}
            </div>
            {open && (
                <div ref={panel} id={panelId} className={styles.panel}>
                    <input ref={input} className={styles.input} value={query} type="search"
                        aria-label={placeholder} placeholder={options ? placeholder : "Search styles & substyles"}
                        onChange={event => setQuery(event.target.value)}
                        onKeyDown={event => {
                            if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                                event.preventDefault();
                                container.current?.querySelector<HTMLButtonElement>("[data-match]")?.click();
                            }
                        }} />
                    <div className={styles.options} key={term}>
                        {choices.map(value => (
                            <button type="button" data-choice data-match key={value ?? "all"} className={styles.choice}
                                aria-pressed={value === selectedValue} onClick={() => select(value)}>
                                {value ?? allLabel}
                                {value === selectedValue && <span aria-hidden="true">✓</span>}
                            </button>
                        ))}
                        {options ? !choices.length && <p className={styles.noResults} role="status">No matches found</p> :
                            <StyleTree mode="filter" query={term} style={selectedValue} substyle={selectedSubstyle}
                                showAll={showAll} onSelect={select} />}
                    </div>
                </div>
            )}
        </div>
    );
}
