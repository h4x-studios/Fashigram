"use client";

import { useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { demoStore } from '../demo-store';
import CircleIcon from '../components/CircleIcon';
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
    const [description, setDescription] = useState(circle.description || '');
    const [editing, setEditing] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const lock = useRef(false);

    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (lock.current || (!owner && !pending)) return;
        lock.current = true;
        setBusy(true);
        setError('');
        const value = new FormData(event.currentTarget).get('description')?.toString().trim() || '';
        try {
            if (pending) {
                const accepted = await demoStore.acceptCircleInvite(circle.id, userId);
                if (!accepted) throw Error();
                if (onAccepted) onAccepted();
                else router.push(`/circles/${circle.id}`);
                return;
            }
            const updated = await demoStore.updateCircle(circle.id, circle.name, value);
            if (!updated) throw Error();
            setDescription(value);
            setEditing(false);
        } catch {
            setError(pending
                ? 'Could not accept this invitation. Check whether it is still pending and try again.'
                : 'Could not save the description. Your changes are still here.');
        }
        lock.current = false;
        setBusy(false);
    };

    const heading = (
        <>
            <span aria-hidden="true"><CircleIcon size={detail ? 48 : 38} staticIcon /></span>
            <div className={styles.identity}>
                <span className={styles.label}>{pending ? 'Invitation' : owner ? 'Owner' : 'Member'}</span>
                {detail ? <h1 className={styles.title}>{circle.name}</h1> : <h3>{circle.name}</h3>}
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
                        Description
                        <textarea name="description" defaultValue={description} rows={3} autoFocus disabled={busy} />
                    </label>
                    <div className={styles.row}>
                        <button className={styles.primary} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
                        <button className={styles.secondary} type="button" disabled={busy}
                            onClick={() => { setEditing(false); setError(''); }}>Cancel</button>
                    </div>
                </form>
            ) : (
                <>
                    {description && <p className={styles.description}>{description}</p>}
                    {owner && <button className={styles.textButton} onClick={() => setEditing(true)}>
                        Edit description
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
            {error && <p role="alert" className={styles.error}>{error}</p>}
        </article>
    );
}
