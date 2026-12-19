"use client";

import { CheckIcon, StarIcon } from '../components/Icons';
import styles from "./StyleChip.module.css";

interface StyleChipProps {
    disabled?: boolean;
    label: string;
    parentStyle?: string;
    count: number;
    isDeclared?: boolean;
    isVoted?: boolean;
    onClick?: () => void;
}

export default function StyleChip({ label, parentStyle, disabled, count, isDeclared = false, isVoted = false, onClick }: StyleChipProps) {
    // Bucketing logic
    let sizeClass = styles.sizeSmall;
    if (count > 50) sizeClass = styles.sizeLarge;
    else if (count > 10) sizeClass = styles.sizeMedium;

    const name = parentStyle ? `substyle ${label} under ${parentStyle}` : `style ${label}`;
    return (
        <button
            type="button"
            disabled={disabled}
            aria-pressed={isVoted}
            aria-label={`${isDeclared ? "Declared" : "Suggested"} ${name}, ${count} ${count === 1 ? "vote" : "votes"}`}
            className={`${styles.chipContainer} ${isDeclared ? styles.declared : ''} ${isVoted ? styles.voted : ''} ${sizeClass}`}
            onClick={onClick}
        >
            <span className={styles.styleBubble}>
                {isDeclared && <StarIcon />}{label}
            </span>
            <span className={styles.voteBubble}>
                {isVoted && <CheckIcon />}{count}
            </span>
        </button>
    );
}
