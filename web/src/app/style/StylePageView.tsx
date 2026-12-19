"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { PostData, demoStore } from '../demo-store';
import { STYLE_INFO } from '../data/style-data';
import { STYLES } from '../data/styles';
import { Tiles, TopFeed } from '../feed/FeedResults';
import styles from './style.module.css';

function StyleFeed({ name, top }: { name: string; top: boolean }) {
    const [posts, setPosts] = useState<PostData[] | null>(null);
    const [failed, setFailed] = useState(false);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        let active = true;
        Promise.all([demoStore.getAllPosts(), demoStore.getPostIdsWithSuggestedSubstyles(name, null)]).then(([allPosts, suggested]) => {
            if (!active) return;
            setPosts(allPosts.filter(post => post.style === name || suggested.has(post.id)));
        }).catch(() => {
            if (active) setFailed(true);
        });

        return () => { active = false; };
    }, [name, attempt]);

    if (failed) {
        return (
            <div role="alert" className={styles.message}>
                <p>We couldn’t load these looks.</p>
                <button type="button" className={styles.action} onClick={() => {
                    setFailed(false);
                    setAttempt(value => value + 1);
                }}>
                    Try again
                </button>
            </div>
        );
    }

    if (!posts) return <p className={styles.message} role="status">Loading looks…</p>;
    if (!posts.length) return <p className={styles.message} role="status">No posts in this style yet.</p>;

    return (
        <div className={styles.feed}>
            {top ? <TopFeed posts={posts} /> : <Tiles posts={posts} />}
        </div>
    );
}

export default function StylePageView({ styleName }: { styleName: string }) {
    const [activeTab, setActiveTab] = useState<'new' | 'top'>('new');
    const matchesName = (key: string) => key.toLowerCase() === styleName.toLowerCase();
    const guide = Object.keys(STYLE_INFO).find(matchesName);
    const name = STYLES.find(matchesName) ?? guide;

    if (!name) {
        return (
            <main className={styles.message}>
                <h1 className={styles.title}>Style not found</h1>
                <p>We don’t have a page for “{styleName}” yet.</p>
                <Link href="/" className={styles.action}>Return Home</Link>
            </main>
        );
    }

    const info = guide ? STYLE_INFO[guide] : undefined;
    const title = info?.name ?? name;
    return (
        <main className={styles.container}>
            <div className={styles.titleArea}>
                <h1 className={styles.title}>{title}</h1>
                {info?.subtitle && <p className={styles.subtitle}>{info.subtitle}</p>}
            </div>

            {info?.blurb && <p className={styles.blurbText}>{info.blurb}</p>}

            <div className={styles.tabs} role="group" aria-label="Style feed">
                <button
                    type="button"
                    className={styles.tab}
                    aria-pressed={activeTab === 'new'}
                    onClick={() => setActiveTab('new')}
                >
                    New
                </button>
                <button
                    type="button"
                    className={styles.tab}
                    aria-pressed={activeTab === 'top'}
                    onClick={() => setActiveTab('top')}
                >
                    Top
                </button>
            </div>
            <StyleFeed key={name} name={name} top={activeTab === 'top'} />
        </main>
    );
}
