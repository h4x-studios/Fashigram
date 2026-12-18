"use client";

import { useEffect, useRef, useState } from 'react';
import { demoStore } from '../demo-store';
import CircleAccess from '../circles/CircleAccess';
import type { Membership } from '../circles/CircleCard';
import CircleDialog from './CircleDialog';
import NavigationLink from './NavigationLink';
import CircleIcon from './CircleIcon';
import { CreateCircleForm } from './CreateCircleModal';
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
    const [message, setMessage] = useState<{ text: string; circleId?: string }>();
    const [creating, setCreating] = useState(false);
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

    const toggle = async (circle: Pick<Choice['circle'], 'id' | 'name'>, addedBy?: string, created = false) => {
        if (lock.current) return;
        lock.current = true;
        setBusyId(circle.id);
        setError('');
        setMessage(undefined);
        try {
            const success = addedBy
                ? await demoStore.removeFromSpotlight(postId, circle.id)
                : await demoStore.addToSpotlight(postId, circle.id, userId);
            if (!success) throw Error();
            setChoices(current => current && current.map(choice => choice.circle.id === circle.id
                ? { ...choice, addedBy: addedBy ? undefined : userId } : choice));
            setMessage(addedBy ? { text: `Removed from ${circle.name}.` }
                : { text: `Added to ${circle.name}.`, circleId: circle.id });
        } catch {
            setError(created
                ? `Created ${circle.name}, but couldn’t confirm the look was added. Check its Spotlight below.`
                : `Could not update ${circle.name}. Refresh to check its Spotlight.`);
        } finally {
            lock.current = false;
            setBusyId('');
            if (created) setRevision(n => n + 1);
        }
    };

    return (
        <div className={circles.stack}>
            <p className={styles.status} role="status">{message?.text}{message?.circleId && <>
                {' '}<NavigationLink className={circles.textButton} href={`/circles/${message.circleId}`}>View circle</NavigationLink>
            </>}</p>
            {!error && !choices && <p role="status">{busyId ? 'Adding look…' : 'Loading circles…'}</p>}
            {choices && (creating || !choices.length) && <>
                <p>{choices.length ? 'Create a new circle for this look.' : 'Create your first circle to save this look.'}</p>
                <CreateCircleForm userId={userId} submitLabel="Create circle and add look" onCreated={(id, name) => {
                    setCreating(false);
                    setChoices(null);
                    void toggle({ id, name }, undefined, true);
                }} />
                {choices.length
                    ? <button type="button" className={circles.textButton} onClick={() => setCreating(false)}>Back to circles</button>
                    : <NavigationLink href="/circles/invites" className={circles.textButton}>View invitations</NavigationLink>}
            </>}
            {!creating && choices?.map(choice => {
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
                        onClick={() => toggle(circle, addedBy)}
                    >
                        <CircleIcon />
                        <span className={styles.name}>{circle.name}</span>
                        <span className={styles.action}>
                            {busyId === circle.id ? 'Saving…' : readOnly ? 'Already in Spotlight' : addedBy ? 'Remove' : 'Add'}
                        </span>
                    </button>
                );
            })}
            {!creating && !!choices?.length && <button type="button" className={circles.textButton}
                disabled={!!busyId} onClick={() => { setError(''); setMessage(undefined); setCreating(true); }}>
                <CircleIcon size={22} withPlus /> Create a circle
            </button>}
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
        </div>
    );
}
