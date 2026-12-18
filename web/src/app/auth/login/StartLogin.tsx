"use client";

import { useEffect, useRef } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import styles from '../auth.module.css';

export default function StartLogin({ action, destination }: { action: string; destination: string }) {
    const { loading, user } = useAuth();
    const form = useRef<HTMLFormElement>(null);
    const started = useRef(false);

    useEffect(() => {
        if (loading || started.current) return;
        started.current = true;
        if (user) window.location.replace(destination);
        else form.current?.requestSubmit();
    }, [loading, user, destination]);

    return <main className={styles.container}>
        <form ref={form} method="post" action={action}>
            <p role="status">Opening Fashigram…</p>
            <noscript><button type="submit" className={styles.submitButton}>Sign in</button></noscript>
        </form>
    </main>;
}
