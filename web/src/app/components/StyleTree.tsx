"use client";

import { useState } from "react";
import { ALL_STYLES, getSubstylesForStyle } from "../data/styles";
import type { StyleBranch } from "../data/styleVotes";
import { CheckIcon, ChevronDownIcon } from "./Icons";
import styles from "./StyleTree.module.css";

type StyleTreeProps = {
    query: string;
    onSelect: (style: string, substyle: string | null) => void;
} & ({
    mode: "filter";
    style: string | null;
    substyle: string | null;
    showAll: boolean;
} | {
    mode: "suggest";
    existing: StyleBranch[];
    scope?: string;
});

export default function StyleTree(props: StyleTreeProps) {
    const [expanded, setExpanded] = useState<Record<string, boolean>>({});
    const term = props.query.trim().toLowerCase();
    const matches = (name: string) => name.toLowerCase().includes(term);
    const suggesting = props.mode === "suggest";
    const scope = suggesting ? props.scope : undefined;
    const branches = (scope ? [scope] : ALL_STYLES).map(style => {
        const existing = suggesting ? props.existing.find(branch => branch.style === style) : undefined;
        const selected = !suggesting && props.style === style;
        const parentMatch = !scope && matches(style);
        const all = getSubstylesForStyle(style);
        const children = parentMatch ? all : all.filter(matches);
        const open = expanded[style] ?? (!!term || selected);
        return { style, existing, selected, parentMatch, children, open };
    }).filter(row => (row.parentMatch && !row.existing) || row.children.length)
        .sort((a, b) => Number(b.parentMatch) - Number(a.parentMatch) ||
            Number(!!b.existing) - Number(!!a.existing));

    if (!branches.length && (suggesting || !props.showAll)) {
        return <p className={styles.empty} role="status">No matching styles found</p>;
    }

    function choice(style: string, child: string | null, active: boolean, match = true) {
        return (
            <button type="button" className={styles.choice} data-choice data-match={match || undefined}
                aria-pressed={suggesting ? undefined : active} disabled={suggesting && active}
                onClick={() => props.onSelect(style, child)}>
                {child ?? style}
                {active ? <CheckIcon /> : suggesting && <span aria-hidden="true">+</span>}
            </button>
        );
    }

    function disclosure(style: string, count: number, open: boolean, onPhoto: boolean) {
        return (
            <button type="button" className={styles.expand} data-choice
                aria-label={`${open ? "Hide" : "Show"} substyles for ${style}`}
                aria-expanded={open}
                onClick={() => setExpanded(prev => ({ ...prev, [style]: !open }))}>
                {suggesting && <strong>{style}</strong>}
                <span>{onPhoto ? "On this photo" : `${count} ${count === 1 ? "substyle" : "substyles"}`}</span>
                <ChevronDownIcon />
            </button>
        );
    }

    return (
        <div className={suggesting ? styles.suggestions : styles.filters}>
            {branches.map(({ style, existing, selected, parentMatch, children, open }) => (
                <div key={style} className={styles.branch}>
                    {!scope && <div className={styles.row}>
                        {(!suggesting || !children.length) &&
                            choice(style, null, !suggesting && selected && !props.substyle, parentMatch)}
                        {children.length > 0 && disclosure(style, children.length, open, !!existing)}
                        {suggesting && children.length > 0 && !existing && (
                            <button type="button" className={styles.add} aria-label={`Suggest ${style}`}
                                onClick={() => props.onSelect(style, null)}>+</button>
                        )}
                    </div>}
                    {(scope || open) && children.length > 0 && (
                        <div role="group" aria-label={`${style} substyles`} className={scope ? undefined : styles.children}>
                            {children.map(child => (
                                <div className={styles.row} key={child}>
                                    {choice(style, child, suggesting
                                        ? !!existing?.substyles.includes(child)
                                        : selected && props.substyle === child)}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            ))}
        </div>
    );
}
