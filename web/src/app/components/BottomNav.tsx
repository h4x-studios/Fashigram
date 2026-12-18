"use client";

import { usePathname } from 'next/navigation';
import { useAuth } from '../contexts/AuthContext';
import NavigationLink from './NavigationLink';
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
                <NavigationLink href="/" className={styles.item} aria-current={home ? 'page' : undefined}>
                    <HomeIcon className={styles.icon} filled={home} />
                    Home
                </NavigationLink>
                <NavigationLink href="/create" className={styles.item} aria-current={pathname === '/create' ? 'page' : undefined}>
                    <span className={styles.fab}><PlusIcon /></span>
                    Create
                </NavigationLink>
                <NavigationLink href="/circles" className={styles.item} aria-current={pathname.startsWith('/circles') ? 'page' : undefined}>
                    <CircleIcon className={styles.icon} />
                    Circles
                </NavigationLink>
                {loading || user ? (
                    <NavigationLink href="/profile/you" className={styles.item} aria-current={profile ? 'page' : undefined}>
                        <UserIcon className={styles.icon} filled={profile} /> Profile
                    </NavigationLink>
                ) : (
                    <form className={styles.signIn} method="post" action="/auth/connect">
                        <button type="submit" className={styles.item}><UserIcon className={styles.icon} /> Profile</button>
                    </form>
                )}
            </div>
        </nav>
    );
}
