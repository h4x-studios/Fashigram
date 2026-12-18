"use client";

import { useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { demoStore } from '../demo-store';
import CircleIcon from '../components/CircleIcon';
import CircleDialog from '../components/CircleDialog';
import styles from './circles.module.css';

export type Membership = Awaited<ReturnType<typeof demoStore.getCircleMemberships>>[number];

interface CircleCardProps {
    membership: Membership;
    userId: string;
    detail?: boolean;
    onAccepted?: () => void;
}

export default function CircleCard({ membership, userId, detail, onAccepted }: CircleCardProps) {
    const { circle, role, status } = membership;
    const pending = status === 'INVITED';
    const owner = !pending && role === 'OWNER' && circle.owner_user_id === userId;
    const router = useRouter();
    const [name, setName] = useState(circle.name);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [description, setDescription] = useState(circle.description || '');
    const [editing, setEditing] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const lock = useRef(false);

    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (lock.current || (!owner && !pending)) return;
        const fields = new FormData(event.currentTarget);
        const nextName = fields.get('name')?.toString().trim();
        if (!pending && !nextName) {
            setError('Enter a circle name.');
            return;
        }
        lock.current = true;
        setBusy(true);
        setError('');
        const value = fields.get('description')?.toString().trim() || '';
        try {
            if (pending) {
                const accepted = await demoStore.acceptCircleInvite(circle.id, userId);
                if (!accepted) throw Error();
                if (onAccepted) onAccepted();
                else router.push(`/circles/${circle.id}`);
                return;
            }
            if (!nextName || !await demoStore.updateCircle(circle.id, nextName, value)) throw Error();
            setName(nextName);
            setDescription(value);
            setEditing(false);
        } catch {
            setError(pending
                ? 'Could not accept this invitation. Check whether it is still pending and try again.'
                : 'Could not save this circle. Your changes are still here.');
        }
        lock.current = false;
        setBusy(false);
    };

    const deleteCircle = async () => {
        if (!owner || !confirmDelete || lock.current) return;
        lock.current = true;
        setBusy(true);
        setError('');
        try {
            if (!await demoStore.deleteCircle(circle.id, userId)) throw Error();
            router.replace('/circles');
        } catch {
            setError('Could not delete this circle. Try again.');
            lock.current = false;
            setBusy(false);
        }
    };

    const heading = (
        <>
            <CircleIcon size={detail ? 48 : 38} />
            <div className={styles.identity}>
                <span className={styles.label}>{pending ? 'Invitation' : owner ? 'Owner' : 'Member'}</span>
                {detail ? <h1 className={styles.title}>{name}</h1> : <h3>{name}</h3>}
            </div>
        </>
    );

    return (
        <article className={styles.card}>
            {!detail && !pending ? (
                <Link href={`/circles/${circle.id}`} className={styles.row}>{heading}</Link>
            ) : <div className={styles.row}>{heading}</div>}
            {editing && owner ? (
                <form onSubmit={submit} className={styles.stack}>
                    <label className={styles.field}>
                        Circle name
                        <input name="name" defaultValue={name} required autoFocus disabled={busy} />
                    </label>
                    <label className={styles.field}>
                        Description
                        <textarea name="description" defaultValue={description} rows={3} disabled={busy} />
                    </label>
                    <div className={styles.row}>
                        <button className={styles.primary} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
                        <button className={styles.secondary} type="button" disabled={busy}
                            onClick={() => { setEditing(false); setError(''); }}>Cancel</button>
                    </div>
                    {detail && <button type="button" className={styles.textButton} disabled={busy}
                        onClick={() => { setConfirmDelete(true); setError(''); }}>Delete circle</button>}
                </form>
            ) : (
                <>
                    {description && <p className={styles.description}>{description}</p>}
                    {owner && <button className={styles.textButton} onClick={() => setEditing(true)}>
                        Edit circle
                    </button>}
                </>
            )}
            {pending && role === 'MEMBER' && (
                <form onSubmit={submit}>
                    <button type="submit" className={styles.primary} disabled={busy}>
                        {busy ? 'Joining…' : 'Accept'}
                    </button>
                </form>
            )}
            {confirmDelete && owner && <CircleDialog title="Delete circle?" onClose={() => {
                if (!lock.current) { setConfirmDelete(false); setError(''); }
            }}>
                <div className={styles.stack}>
                    <p>Deleting <strong>{name}</strong> removes it for all members, including invitations and Spotlight entries. The original posts stay on Fashigram.</p>
                    {error && <p role="alert" className={styles.error}>{error}</p>}
                    <div className={styles.row}>
                        <button className={styles.secondary} disabled={busy}
                            onClick={() => { setConfirmDelete(false); setError(''); }}>Cancel</button>
                        <button className={styles.primary} disabled={busy} onClick={deleteCircle}>
                            {busy ? 'Deleting…' : 'Delete circle'}
                        </button>
                    </div>
                </div>
            </CircleDialog>}
            {!confirmDelete && error && <p role="alert" className={styles.error}>{error}</p>}
        </article>
    );
}
