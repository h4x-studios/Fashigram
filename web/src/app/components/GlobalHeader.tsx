"use client";

import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { MenuIcon, ArrowLeftIcon, SearchIcon } from './Icons';
import Logo from './Logo';
import Sidebar from './Sidebar';
import { isPostPath } from '../paths';
import styles from './GlobalHeader.module.css';

function MenuButton() {
    const [open, setOpen] = useState(false);

    return (
        <>
            <button
                type="button"
                className={styles.iconButton}
                aria-label="Open menu"
                aria-haspopup="dialog"
                aria-expanded={open}
                onClick={() => setOpen(true)}
            >
                <MenuIcon />
            </button>
            {open && <Sidebar onClose={() => setOpen(false)} />}
        </>
    );
}

export default function GlobalHeader() {
    const pathname = usePathname();
    const router = useRouter();
    const isHome = pathname === '/';
    const trail = useRef<string[]>([]);

    // A direct visitor's browser history can include other sites.
    // Only go back to a page observed during this app session.
    useEffect(() => {
        const pages = trail.current;
        if (pages.at(-1) !== pathname) pages.push(pathname);

        function onHistoryChange() {
            if (pages.at(-2) === window.location.pathname) pages.pop();
            else pages.length = 0;
        }

        window.addEventListener('popstate', onHistoryChange);
        return () => window.removeEventListener('popstate', onHistoryChange);
    }, [pathname]);

    function goBack() {
        if (trail.current.length > 1 && window.history.length > 1) router.back();
        else if (isPostPath(pathname)) window.location.replace('/');
        else router.replace('/');
    }

    return (
        <header className={styles.header}>
            {isHome ? <MenuButton /> : (
                <button type="button" className={styles.iconButton} aria-label="Back" onClick={goBack}>
                    <ArrowLeftIcon />
                </button>
            )}
            <Logo variant="full" size={40} />
            {isHome && (
                <button
                    type="button"
                    className={styles.iconButton}
                    aria-label="Search styles"
                    onClick={() => window.dispatchEvent(new Event('fashigram:search-style'))}
                >
                    <SearchIcon />
                </button>
            )}
        </header>
    );
}
