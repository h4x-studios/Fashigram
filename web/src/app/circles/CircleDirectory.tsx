"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { demoStore } from '../demo-store';
import CircleIcon from '../components/CircleIcon';
import { ChevronRightIcon } from '../components/Icons';
import CreateCircleModal from '../components/CreateCircleModal';
import CircleAccess from './CircleAccess';
import CircleCard, { type Membership } from './CircleCard';
import styles from './circles.module.css';

export default function CircleDirectory({ invitations = false }: { invitations?: boolean }) {
    return (
        <main className={styles.container}>
            <div>
                <h1 className={styles.title}><CircleIcon size={34} /> {invitations ? 'Pending invites' : 'Circles'}</h1>
                <p className={styles.description}>{invitations
                    ? 'Accept an invitation to see the looks a circle has chosen.'
                    : 'Collect looks with people who share your style.'}</p>
            </div>
            <CircleAccess>{userId => <MembershipList userId={userId} invitations={invitations} />}</CircleAccess>
        </main>
    );
}

function MembershipList({ userId, invitations }: { userId: string; invitations: boolean }) {
    const [memberships, setMemberships] = useState<Membership[] | null>(null);
    const [failed, setFailed] = useState(false);
    const [revision, setRevision] = useState(0);
    const [creating, setCreating] = useState(false);

    useEffect(() => {
        let current = true;
        demoStore.getCircleMemberships(userId).then(
            entries => { if (current) setMemberships(entries); },
            () => { if (current) setFailed(true); }
        );
        return () => { current = false; };
    }, [userId, revision]);

    if (failed) return (
        <div className={styles.notice}>
            <p role="alert">Could not load your circles.</p>
            <button className={styles.secondary} onClick={() => { setFailed(false); setRevision(n => n + 1); }}>
                Try again
            </button>
        </div>
    );
    if (!memberships) return <p role="status">Loading circles…</p>;

    const pending = memberships.filter(({ status }) => status === 'INVITED');
    const visible = invitations ? pending : memberships.filter(({ status }) => status === 'ACTIVE');
    return (
        <>
            {invitations ? (
                <Link className={styles.textButton} href="/circles"><CircleIcon size={20} /> My circles</Link>
            ) : (
                <Link className={styles.inbox} href="/circles/invites">
                    <span>Pending invites</span>
                    <span className={styles.count}>{pending.length}</span>
                    <ChevronRightIcon />
                </Link>
            )}
            <div className={styles.sectionRow}>
                <h2 className={styles.sectionTitle}>{invitations ? 'Invitations' : 'My circles'}</h2>
                {!invitations && (
                    <button className={styles.primary} onClick={() => setCreating(true)}>
                        <CircleIcon size={22} withPlus /> Create circle
                    </button>
                )}
            </div>
            {visible.length ? visible.map(membership => (
                <CircleCard key={membership.circle.id} membership={membership} userId={userId} />
            )) : (
                <div className={styles.notice}>
                    <p>{invitations ? 'No invitations waiting.'
                        : pending.length ? 'Review your invitations to join a circle.'
                            : 'Create a circle and invite someone by their Fashigram username.'}</p>
                </div>
            )}
            {creating && <CreateCircleModal isOpen onClose={() => setCreating(false)} />}
        </>
    );
}
