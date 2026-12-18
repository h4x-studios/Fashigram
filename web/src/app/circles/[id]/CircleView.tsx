"use client";

import { useState, useEffect, type FormEvent } from 'react';
import Link from 'next/link';
import { demoStore, type PostData } from '../../demo-store';
import Image from 'next/image';
import LookImage from '../../feed/LookImage';
import { StackIcon } from '../../components/Icons';
import { postPath, profilePath } from '../../paths';
import CircleIcon from '../../components/CircleIcon';
import CircleAccess from '../CircleAccess';
import CircleCard, { type Membership } from '../CircleCard';
import styles from '../circles.module.css';

export default function CircleView({ circleId }: { circleId: string }) {
    return (
        <main className={styles.container}>
            <CircleAccess>{userId => <CircleDetail key={circleId} circleId={circleId} userId={userId} />}</CircleAccess>
        </main>
    );
}

type View = { membership?: Membership; posts: PostData[] };

function CircleDetail({ circleId, userId }: { circleId: string; userId: string }) {
    const [view, setView] = useState<View | null>(null);
    const [failed, setFailed] = useState(false);
    const [revision, setRevision] = useState(0);
    const reload = () => {
        setView(null);
        setFailed(false);
        setRevision(n => n + 1);
    };

    useEffect(() => {
        let current = true;
        const load = async () => {
            const [membership] = await demoStore.getCircleMemberships(userId, circleId);
            // Even a public circle title does not imply access to the members' Spotlight.
            const posts = membership?.status === 'ACTIVE'
                ? await demoStore.getSpotlightPostsForCircle(circleId)
                : [];
            if (current) setView({ membership, posts });
        };
        load().catch(() => { if (current) setFailed(true); });
        return () => { current = false; };
    }, [circleId, userId, revision]);

    if (failed) return (
        <div className={styles.notice}>
            <p role="alert">Could not load this circle.</p>
            <button className={styles.secondary} onClick={reload}>Try again</button>
        </div>
    );
    if (!view) return <p role="status">Loading circle…</p>;
    if (!view.membership) return (
        <div className={styles.notice}>
            <h1 className={styles.title}><CircleIcon size={34} /> Circle unavailable</h1>
            <p>You need an invitation to join a circle.</p>
            <Link href="/circles" className={styles.secondary}><CircleIcon size={20} /> My circles</Link>
        </div>
    );

    return (
        <>
            <CircleCard membership={view.membership} userId={userId} detail onAccepted={reload} />
            {view.membership.status === 'ACTIVE' && (
                <>
                    <InviteMember circleId={circleId} userId={userId} />
                    <h2 className={styles.sectionTitle}>Spotlight</h2>
                    {view.posts.length ? (
                        <div className={styles.feed}>
                            {view.posts.map(post => <SpotlightPost key={post.id} post={post} />)}
                        </div>
                    ) : (
                        <div className={styles.notice}>
                            <p>No looks in the Spotlight yet. Open a post and choose this circle to add it.</p>
                            <Link href="/" className={styles.secondary}>Discover looks</Link>
                        </div>
                    )}
                </>
            )}
        </>
    );
}

function SpotlightPost({ post }: { post: PostData }) {
    return <article className={styles.look}>
        <Link className={styles.author} href={profilePath(post.username)}>
            {post.avatarUrl ? <Image unoptimized src={post.avatarUrl} alt="" width={40} height={40} />
                : <span aria-hidden="true">{post.username.slice(0, 1).toUpperCase()}</span>}
            @{post.username}
        </Link>
        <Link href={postPath(post)} className={styles.photo} aria-label={`Open ${post.style} look by @${post.username}`}>
            <LookImage src={post.images[0]} fit="contain" sizes="(min-width: 560px) 510px, 94vw"
                alt={post.descriptions?.[0] || post.style} />
            {post.images.length > 1 && <span className={styles.photoCount}><StackIcon /> {post.images.length}</span>}
        </Link>
        <p><strong>{post.style}</strong>{post.caption && ' · ' + post.caption}</p>
    </article>;
}

function InviteMember({ circleId, userId }: { circleId: string; userId: string }) {
    const [username, setUsername] = useState('');
    const [sending, setSending] = useState(false);
    const [message, setMessage] = useState('');
    const [invited, setInvited] = useState('');
    const handle = username.trim().replace(/^@/, '').toLowerCase();
    const submit = async (event: FormEvent) => {
        event.preventDefault();
        if (!handle || sending) return;
        setSending(true);
        setMessage('');
        setInvited('');
        try {
            const sent = await demoStore.inviteToCircle(circleId, handle, userId);
            if (!sent) throw Error();
            setInvited(handle);
            setUsername('');
        } catch {
            setMessage('Could not invite this person. Check the username or an existing invitation.');
        } finally {
            setSending(false);
        }
    };

    return (
        <details className={styles.invite}>
            <summary>Invite someone</summary>
            <form onSubmit={submit} className={styles.stack}>
                <label className={styles.field}>
                    Fashigram username
                    <input value={username} autoCapitalize="none" autoComplete="off" disabled={sending}
                        onChange={e => { setUsername(e.target.value); setMessage(''); setInvited(''); }} required />
                </label>
                <button className={styles.primary} disabled={sending || !handle}>
                    {sending ? 'Sending…' : 'Send invitation'}
                </button>
                <span role="status">{invited
                    ? <>Invited <Link href={profilePath(invited)}>@{invited}</Link>.</> : message}</span>
            </form>
        </details>
    );
}
