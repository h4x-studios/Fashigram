"use client";

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useAuth } from '../contexts/AuthContext';
import styles from './Sidebar.module.css';
import { UserIcon } from './Icons';
import CircleIcon from './CircleIcon';
import Logo from './Logo';

export default function Sidebar({ onClose }: { onClose: () => void }) {
    const dialog = useRef<HTMLDialogElement>(null);
    const { user, signOut } = useAuth();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(false);

    useEffect(() => {
        const drawer = dialog.current;
        if (!drawer) return;
        const before = document.body.style.overflow;
        const trigger = document.activeElement;
        drawer.showModal();
        document.body.style.overflow = 'hidden';
        return () => {
            drawer.close();
            document.body.style.overflow = before;
            if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
        };
    }, []);

    async function handleLogout() {
        setBusy(true);
        setError(false);
        try {
            await signOut();
            onClose();
        } catch {
            setError(true);
            setBusy(false);
        }
    }

    return createPortal(
        <dialog
            aria-label="Main menu"
            className={styles.dialog}
            ref={dialog}
            onCancel={onClose}
            onClick={event => {
                if (event.target === event.currentTarget) onClose();
            }}
        >
            <div className={styles.drawer}>
                <div className={styles.header}>
                    <Logo size={40} clickable={false} color="white" />
                    <button type="button" className={styles.close} aria-label="Close menu" onClick={onClose}>×</button>
                </div>
                <nav className={styles.menu} aria-label="Account">
                    {user && (
                        <Link className={styles.menuItem} href="/profile/you" onClick={onClose}>
                            <UserIcon filled /> Profile
                        </Link>
                    )}
                    <Link className={styles.menuItem} href="/circles" onClick={onClose}>
                        <CircleIcon size={24} className={styles.circleIcon} /> Circles
                    </Link>
                    {user ? (
                        <button type="button" className={styles.menuItem} disabled={busy} onClick={handleLogout}>
                            <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
                            </svg>
                            {busy ? 'Signing out…' : 'Log Out'}
                        </button>
                    ) : (
                        <form method="post" action="/auth/connect">
                            <button className={styles.menuItem} type="submit"><UserIcon /> Log In</button>
                        </form>
                    )}
                </nav>
                {error && <p className={styles.error} role="alert">Could not log out. Try again.</p>}
            </div>
        </dialog>,
        document.body
    );
}
