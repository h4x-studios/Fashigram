"use client";

import { useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { demoStore } from '../demo-store';
import { CircleSetupError } from '../supabase-store';
import CircleAccess from '../circles/CircleAccess';
import CircleIcon from './CircleIcon';
import CircleDialog from './CircleDialog';
import styles from '../circles/circles.module.css';

interface CreateCircleModalProps {
    isOpen: boolean;
    onClose: () => void;
    onCreated?: (circleId: string) => void;
}

export default function CreateCircleModal({ isOpen, onClose, onCreated }: CreateCircleModalProps) {
    const router = useRouter();
    if (!isOpen) return null;

    return (
        <CircleDialog title="Create a circle" onClose={onClose}>
            <CircleAccess>{userId => (
                <CreateCircleForm userId={userId} onCreated={id => {
                    if (onCreated) onCreated(id);
                    else router.push(`/circles/${id}`);
                    onClose();
                }} />
            )}</CircleAccess>
        </CircleDialog>
    );
}

interface CreateCircleFormProps {
    userId: string;
    onCreated: (id: string, name: string) => void;
    submitLabel?: string;
}

export function CreateCircleForm({ userId, onCreated, submitLabel = 'Create circle' }: CreateCircleFormProps) {
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [createdId, setCreatedId] = useState<string>();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const lock = useRef(false);

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        if (!name.trim() || lock.current) return;
        lock.current = true;
        setBusy(true);
        setError('');
        try {
            if (createdId) {
                await demoStore.addCircleOwner(createdId, userId);
                onCreated(createdId, name.trim());
            } else {
                const circle = await demoStore.createCircle(name.trim(), description.trim(), userId);
                onCreated(circle.id, circle.name);
            }
        } catch (failure) {
            if (failure instanceof CircleSetupError) {
                setCreatedId(failure.circleId);
                setError(failure.message);
            } else {
                setError(createdId ? 'Could not join this circle. Try again.' : 'Could not create your circle. Try again.');
            }
            lock.current = false;
            setBusy(false);
        }
    };

    return (
        <form className={styles.stack} onSubmit={submit}>
            <label className={styles.field}>
                Circle name
                <input required value={name} onChange={e => setName(e.target.value)}
                    placeholder="Tokyo street style" disabled={busy || !!createdId} />
            </label>
            <label className={styles.field}>
                Description (optional)
                <textarea rows={3} value={description} onChange={e => setDescription(e.target.value)}
                    placeholder="What looks will you collect?" disabled={busy || !!createdId} />
            </label>
            {error && <p role="alert" className={styles.error}>{error}</p>}
            <button className={styles.primary} disabled={!name.trim() || busy}>
                <CircleIcon size={22} withPlus />
                {createdId ? busy ? 'Joining…' : 'Retry joining' : busy ? 'Creating…' : submitLabel}
            </button>
        </form>
    );
}
