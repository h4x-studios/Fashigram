"use client";

import { usePathname } from 'next/navigation';
import { useAuth } from '../contexts/AuthContext';
import Link from 'next/link';
import { HomeIcon, PlusIcon, UserIcon } from './Icons';
import CircleIcon from './CircleIcon';
import styles from './BottomNav.module.css';

export default function BottomNav() {
    const pathname = usePathname();
    const { user, loading } = useAuth();
    const home = pathname === '/';
    const profile = pathname.startsWith('/profile/');

    return (
        <nav aria-label="Main" className={styles.nav}>
            <div className={styles.navInner}>
                <Link href="/" className={styles.item} aria-current={home ? 'page' : undefined}>
                    <HomeIcon className={styles.icon} filled={home} />
                    Home
                </Link>
                <Link href="/create" className={styles.item} aria-current={pathname === '/create' ? 'page' : undefined}>
                    <span className={styles.fab}><PlusIcon /></span>
                    Create
                </Link>
                <Link href="/circles" className={styles.item} aria-current={pathname.startsWith('/circles') ? 'page' : undefined}>
                    <CircleIcon size={30} className={styles.circleIcon} animateOnHover />
                    Circles
                </Link>
                <Link href={loading || user ? '/profile/you' : '/auth/login'} className={styles.item} aria-current={profile ? 'page' : undefined}>
                    <UserIcon className={styles.icon} filled={profile} />
                    Profile
                </Link>
            </div>
        </nav>
    );
}
