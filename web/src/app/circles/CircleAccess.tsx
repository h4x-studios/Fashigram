"use client";

import Link from 'next/link';
import { Fragment, type ReactNode } from 'react';
import { useAuth } from '../contexts/AuthContext';
import styles from './circles.module.css';

export default function CircleAccess({ children }: { children: (userId: string) => ReactNode }) {
    const { user, loading } = useAuth();
    if (loading) return <p className={styles.notice} role="status">Loading circles…</p>;
    if (!user || user.is_placeholder_username) {
        return (
            <div className={styles.notice}>
                <p>{user ? 'Choose a username to join a circle.' : 'Sign in to create a circle or see your invitations.'}</p>
                <Link href={user ? '/auth/setup' : '/auth/login'} className={styles.primary}>
                    {user ? 'Choose username' : 'Sign in'}
                </Link>
            </div>
        );
    }
    // Reset membership and edit state when the account changes.
    return <Fragment key={user.id}>{children(user.id)}</Fragment>;
}
