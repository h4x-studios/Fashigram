"use client";

import Image from "next/image";
import { profilePath } from "../paths";
import { Badge } from "@/components/avatar/Badge";
import { ProfileAvatar } from '@/components/avatar/ProfileAvatar';
import { useState, useEffect, useMemo } from "react";
import styles from "./profile.module.css";
import { User, PostData, demoStore } from "../demo-store";
import ProfilePostTile from "./ProfilePostTile";
import FilterDropdown from "../feed/FilterDropdown";
import { matchesSuggestion } from "../data/styleVotes";
import {
    StarIcon, ChevronRightIcon
} from "../components/Icons";

interface ProfileViewProps {
    user: User;
    posts: PostData[];
    isOwner?: boolean;
}

export default function ProfileView({ user, posts, isOwner = false }: ProfileViewProps) {
    const [styleFilter, setStyleFilter] = useState<string | null>(null);
    const [substyleFilter, setSubstyleFilter] = useState<string | null>(null);

    const [includeSuggested, setIncludeSuggested] = useState(true);
    const [attempt, setAttempt] = useState(0);
    const [suggestions, setSuggestions] = useState<{
        posts: PostData[];
        byPost: Record<string, string[]> | null;
    } | null>(null);

    useEffect(() => {
        let active = true;
        const loadSuggestions = async () => {
            const byPost: Record<string, string[]> = {};
            await Promise.all(posts.map(async (post) => {
                byPost[post.id] = await demoStore.getSuggestedStylesForPost(post.id, post.style);
            }));
            if (active) setSuggestions({ posts, byPost });
        };
        if (posts.length && styleFilter && includeSuggested && suggestions?.posts !== posts) {
            loadSuggestions().catch(() => { if (active) setSuggestions({ posts, byPost: null }); });
        }
        return () => { active = false; };
    }, [posts, styleFilter, includeSuggested, suggestions, attempt]);

    const filteredPosts = useMemo(() => {
        if (!styleFilter) return posts;
        if (includeSuggested && posts.length && suggestions?.posts !== posts) return null;
        return posts.filter(post =>
            (post.style === styleFilter && (!substyleFilter || post.substyle === substyleFilter)) ||
            (includeSuggested && matchesSuggestion(suggestions?.byPost?.[post.id] ?? [], styleFilter, substyleFilter))
        );
    }, [posts, styleFilter, substyleFilter, includeSuggested, suggestions]);

    // The store returns newest first. Keep this order, even for suggested matches.
    const months = new Map<string, PostData[]>();
    const formatter = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' });
    for (const post of filteredPosts ?? []) {
        const label = formatter.format(new Date(post.createdAt));
        if (!months.has(label)) months.set(label, []);
        months.get(label)!.push(post);
    }

    return (
        <main className={styles.container}>

            {/* User Details */}
            <section className={styles.userHeader}>
                <a className={styles.identity} href={profilePath(user.username)}>
                    <Badge key={user.username} member={isOwner ? user.id : undefined} username={user.username} className={styles.avatar}>
                        {user.avatarUrl ? <Image unoptimized width={80} height={80} src={user.avatarUrl} alt="" className={styles.avatar} /> :
                            <span aria-hidden="true" className={styles.initial}>{user.username.slice(0,1).toUpperCase()}</span>}
                    </Badge>
                    <div>
                        <h1 className={styles.username}>@{user.username}</h1>
                        {isOwner && <span className={styles.publicLink}>View public profile <ChevronRightIcon /></span>}
                    </div>
                </a>
                {user.bio && <div className={styles.bio}>{user.bio}</div>}
            </section>

            <ProfileAvatar key={user.username} username={user.username} isOwner={isOwner} />

            {/* Filters */}
            <section className={styles.filterSection}>
                <h2>Archive</h2>
                <FilterDropdown
                    selectedValue={styleFilter}
                    selectedSubstyle={substyleFilter}
                    onSelect={(style, substyle) => { setStyleFilter(style); setSubstyleFilter(substyle); }}
                    placeholder="Filter Archive..."
                    icon={<StarIcon className={styleFilter ? styles.starIconActive : ''} filled={!!styleFilter} />}
                    allLabel="All styles"
                />
                <label className={styles.toggle}>
                    <input type="checkbox" checked={includeSuggested} onChange={e => setIncludeSuggested(e.target.checked)} />
                    Include suggested styles
                </label>
            </section>

            {/* Archive Grid */}
            {styleFilter && includeSuggested && suggestions?.posts === posts && !suggestions.byPost ? (
                <div className={styles.emptyState} role="alert">
                    <p>Couldn’t check suggested styles.</p>
                    <button className={styles.resetButton} onClick={() => { setSuggestions(null); setAttempt(n => n + 1); }}>Try again</button>
                </div>
            ) : !filteredPosts ? (
                <p role="status" className={styles.centerMessage}>Filtering archive…</p>
            ) : filteredPosts.length > 0 ? (
                Array.from(months, ([month, looks]) => (
                    <section className={styles.month} key={month}>
                        <h3>{month}</h3>
                        <div className={styles.archiveGrid}>
                            {looks.map(post => <ProfilePostTile key={post.id} post={post} />)}
                        </div>
                    </section>
                ))
            ) : (
                <div className={styles.emptyState}>

                    <p>No posts found in this archive.</p>
                    {styleFilter && (
                        <button
                            className={styles.resetButton}
                            onClick={() => { setStyleFilter(null); setSubstyleFilter(null); }}
                            type="button"
                        >
                            Clear Filter
                        </button>
                    )}
                </div>
            )}

        </main>
    );
}
