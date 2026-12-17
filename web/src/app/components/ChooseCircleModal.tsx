"use client";

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { demoStore } from '../demo-store';
import CircleAccess from '../circles/CircleAccess';
import type { Membership } from '../circles/CircleCard';
import CircleDialog from './CircleDialog';
import CircleIcon from './CircleIcon';
import circles from '../circles/circles.module.css';
import styles from './ChooseCircleModal.module.css';

interface ChooseCircleModalProps {
    postId: string;
    isOpen?: boolean;
    onClose: () => void;
}

export default function ChooseCircleModal({ postId, isOpen = true, onClose }: ChooseCircleModalProps) {
    if (!isOpen) return null;
    return (
        <CircleDialog title="Add to Circle Spotlight" onClose={onClose}>
            <CircleAccess>{userId => (
                <SpotlightChoices key={postId} postId={postId} userId={userId} />
            )}</CircleAccess>
        </CircleDialog>
    );
}

type Choice = Membership & { addedBy?: string };

function SpotlightChoices({ postId, userId }: { postId: string; userId: string }) {
    const [choices, setChoices] = useState<Choice[] | null>(null);
    const [busyId, setBusyId] = useState('');
    const [revision, setRevision] = useState(0);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');
    const lock = useRef(false);

    useEffect(() => {
        let current = true;
        Promise.all([
            demoStore.getCircleMemberships(userId, undefined, true),
            demoStore.getPostSpotlights(postId)
        ]).then(([memberships, entries]) => {
            if (!current) return;
            const addedBy = new Map(entries.map(entry => [entry.circle_id, entry.added_by_user_id]));
            setChoices(memberships.filter(({ status }) => status === 'ACTIVE').map(membership => ({
                ...membership, addedBy: addedBy.get(membership.circle.id)
            })));
        }).catch(() => {
            if (current) setError('Could not load your circles.');
        });
        return () => { current = false; };
    }, [userId, postId, revision]);

    const toggle = async ({ circle, addedBy }: Choice) => {
        if (lock.current) return;
        lock.current = true;
        setBusyId(circle.id);
        setError('');
        setMessage('');
        try {
            const success = addedBy
                ? await demoStore.removeFromSpotlight(postId, circle.id)
                : await demoStore.addToSpotlight(postId, circle.id, userId);
            if (!success) throw Error();
            setChoices(current => current && current.map(choice => choice.circle.id === circle.id
                ? { ...choice, addedBy: addedBy ? undefined : userId } : choice));
            setMessage(addedBy ? `Removed from ${circle.name}.` : `Added to ${circle.name}.`);
        } catch {
            setError(`Could not update ${circle.name}. Refresh to check its Spotlight.`);
        } finally {
            lock.current = false;
            setBusyId('');
        }
    };

    return (
        <div className={circles.stack}>
            {!error && !choices && <p role="status">Loading circles…</p>}
            {choices?.length === 0 && (
                <>
                    <p>Create a circle or accept an invitation to share this look.</p>
                    <Link href="/circles" className={circles.secondary}><CircleIcon size={20} /> My circles</Link>
                </>
            )}
            {choices?.map(choice => {
                const { circle, role, addedBy } = choice;
                const owner = role === 'OWNER' && circle.owner_user_id === userId;
                const readOnly = !!addedBy && addedBy !== userId && !owner;
                return (
                    <button
                        type="button"
                        key={circle.id}
                        className={styles.row}
                        aria-pressed={!!addedBy}
                        disabled={!!busyId || readOnly}
                        onClick={() => toggle(choice)}
                    >
                        <CircleIcon />
                        <span className={styles.name}>{circle.name}</span>
                        <span className={styles.action}>
                            {busyId === circle.id ? 'Saving…' : readOnly ? 'Already in Spotlight' : addedBy ? 'Remove' : 'Add'}
                        </span>
                    </button>
                );
            })}
            {error && (
                <>
                    <p role="alert" className={circles.error}>{error}</p>
                    <button className={circles.secondary} onClick={() => {
                        setChoices(null);
                        setError('');
                        setRevision(n => n + 1);
                    }}>Refresh</button>
                </>
            )}
            <p className={styles.status} role="status">{message}</p>
        </div>
    );
}
