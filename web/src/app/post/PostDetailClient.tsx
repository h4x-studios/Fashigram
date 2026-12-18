"use client";

import { useState, useEffect, useRef } from "react";
import NavigationLink from "../components/NavigationLink";
import styles from "./post.module.css";
import { demoStore, PostData, StyleVote } from "../demo-store";
import StyleChip from "./StyleChip";
import StyleSuggestionModal from "./StyleSuggestionModal";
import { useAuth } from "../contexts/AuthContext";
import Image from "next/image";
import Snap from '../credits/Snap';
import { enabled } from '../credits/model';
import Gallery from "./Gallery";
import { TrashIcon, PinIcon, ChevronRightIcon } from "../components/Icons";
import ChooseCircleModal from "../components/ChooseCircleModal";
import CircleIcon from "../components/CircleIcon";
import { postPath, profilePath } from "../paths";

const MAX_SUGGESTIONS = 2;

export default function PostDetailView({ id, username }: { id: string; username?: string }) {
    const { user } = useAuth();
    const [post, setPost] = useState<PostData | null>(null);
    const [votes, setVotes] = useState<StyleVote[] | null>(null);
    const [voteFailure, setVoteFailure] = useState(false);
    const [saving, setSaving] = useState(false);
    const pending = useRef(false);
    const [retry, setRetry] = useState(0);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [isSpotlightModalOpen, setIsSpotlightModalOpen] = useState(false);
    const [postUnavailable, setPostUnavailable] = useState(false);

    useEffect(() => {
        let active = true;
        demoStore.getPost(id).then(storedPost => {
            if (!active) return;
            // Old bookmarks and stale handles resolve to the actual author of this post.
            if (storedPost && username !== storedPost.username) {
                window.location.replace(postPath(storedPost) + window.location.search + window.location.hash);
                return;
            }
            setPost(storedPost);
            setPostUnavailable(!storedPost);
        }).catch(() => { if (active) setPostUnavailable(true); });
        return () => { active = false; };
    }, [id, username]);

    useEffect(() => {
        let active = true;
        demoStore.getVotesForPost(id).then(rows => {
            if (active) setVotes(rows);
        }).catch(() => { if (active) setVoteFailure(true); });
        return () => { active = false; };
    }, [id, retry]);

    const userVotes = new Set(votes?.filter(v => v.userId === user?.id).map(v => v.style));
    const counts = new Map<string, number>();
    for (const v of votes ?? []) {
        if (v.voteType === 'SUGGESTED' && v.style !== post?.style) {
            counts.set(v.style, (counts.get(v.style) ?? 0) + 1);
        }
    }
    const suggestedStyles = [...counts.keys()].sort((a, b) => counts.get(b)! - counts.get(a)!);

    async function handleVote(style: string, voteType: StyleVote['voteType']) {
        if (!user) {
            setError("Sign in to vote on a style.");
            return;
        }
        if (!votes || pending.current || voteFailure) return;
        if (voteType === 'SUGGESTED' && !counts.has(style) && counts.size >= MAX_SUGGESTIONS) return;
        pending.current = true;
        setSaving(true);
        setError(null);
        try {
            const success = userVotes.has(style)
                ? await demoStore.removeVote(id, style, user.id)
                : await demoStore.addVote({ postId: id, style, userId: user.id, voteType, createdAt: new Date().toISOString() });
            if (!success) setError("Couldn’t confirm your vote. Check the count and try again.");
            setVotes(await demoStore.getVotesForPost(id));
        } catch {
            setVoteFailure(true);
        } finally {
            pending.current = false;
            setSaving(false);
        }
    }

    function handleSuggest(style: string) {
        setIsModalOpen(false);
        void handleVote(style, 'SUGGESTED');
    }

    const handleDelete = async () => {
        if (!user || user.id !== post?.userId) return;

        if (window.confirm("Are you sure you want to permanently delete this post?")) {
            const success = await demoStore.deletePost(id);
            if (success) {
                window.location.replace('/');
            } else {
                setError("Failed to delete post");
            }
        }
    };

    if (postUnavailable) return (
        <div role="alert" className={styles.message}>
            <p>This post is unavailable.</p>
            <NavigationLink href="/">Return Home</NavigationLink>
        </div>
    );
    if (!post || post.id !== id) return <p role="status" className={styles.message}>Loading look…</p>;

    const declaredCount = votes?.filter(v => v.voteType === 'DECLARED' && v.style === post.style).length ?? 0;

    return (
        <>
            <ChooseCircleModal
                postId={post.id}
                isOpen={isSpotlightModalOpen}
                onClose={() => setIsSpotlightModalOpen(false)}
            />

            <div className={styles.container}>
                {/* User Info */}
                <section className={styles.userSection}>
                    {/* Use native navigation here. A production client transition can stall on a loaded look. */}
                    <a href={profilePath(post.username)} className={styles.avatar} aria-label={`View @${post.username}’s profile`}>
                        {post.avatarUrl ? <Image unoptimized width={48} height={48} src={post.avatarUrl} alt="" />
                            : post.username.slice(0, 1).toUpperCase()}
                    </a>
                    <div className={styles.userInfo}>
                        <a href={profilePath(post.username)} className={styles.username}>
                            {post.username}
                        </a>
                        <span className={styles.byline}>{new Date(post.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}</span>
                    </div>

                    {/* Circle Icon and Delete Button */}
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        {user?.id === post.userId && (
                            <button
                                type="button"
                                aria-label="Delete post"
                                onClick={handleDelete}
                                className={styles.deleteButton}
                                title="Delete Post"
                            >
                                <TrashIcon className={styles.trashIcon} />
                            </button>
                        )}
                        <button
                            type="button"
                            aria-label="Add to Circle Spotlight"
                            aria-haspopup="dialog"
                            onClick={() => setIsSpotlightModalOpen(true)}
                            className={styles.userSectionCircleButton}
                            title="Add to Circle Spotlight"
                        >
                            <CircleIcon size={36} withPlus />
                        </button>
                    </div>
                </section>

                {enabled ? <Snap key={post.id+':'+(user?.id ?? 'guest')} post={post} owner={user?.id===post.userId}/> : <Gallery key={post.id} {...post} />}

                {/* Content Section */}
                <section className={styles.contentSection}>
                    <div className={styles.declaredStyle}><strong>Declared style · {post.style}</strong></div>
                    {voteFailure ? <div className={styles.errorMessage} role="alert">Couldn’t load votes. <button type="button"
                        onClick={() => { setVotes(null); setVoteFailure(false); setError(null); setRetry(n => n + 1); }}>Retry</button></div>
                    : !votes ? <p role="status">Loading votes…</p> : (
                    <div className={styles.chipSection}>
                        {/* Declared Primary */}
                        <StyleChip disabled={saving}
                            label={post.style}
                            count={declaredCount}
                            isDeclared={true}
                            isVoted={userVotes.has(post.style)}
                            onClick={() => handleVote(post.style, 'DECLARED')}
                        />

                        {/* Suggested Secondary */}
                        {suggestedStyles.map(s => (
                            <StyleChip disabled={saving}
                                key={s}
                                label={s}
                                count={counts.get(s) ?? 0}
                                isDeclared={false}
                                isVoted={userVotes.has(s)}
                                onClick={() => handleVote(s, 'SUGGESTED')}
                            />
                        ))}

                        {/* Suggest Button */}
                        {suggestedStyles.length < MAX_SUGGESTIONS && (
                            <button type="button" disabled={saving} aria-label="Suggest a style" className={styles.suggestButton} onClick={() => setIsModalOpen(true)}>+</button>
                        )}
                    </div>)}

                    {/* Error Message */}
                    {error && <div role="alert" className={styles.errorMessage}>{error}</div>}

                    {/* Caption */}
                    {post.caption && (
                        <div className={styles.caption}>
                            <a href={profilePath(post.username)} aria-label={`View profile of @${post.username}`}>{post.username}</a>
                            {post.caption}
                        </div>
                    )}

                    <div className={styles.location}>
                        <span><PinIcon /> {post.countryName || "Everywhere"}</span>
                        {post.substyle && <span>{post.substyle}</span>}
                        <a href={`/style/${encodeURIComponent(post.style)}`}>Explore {post.style} <ChevronRightIcon /></a>
                    </div>
                </section>

                {isModalOpen && (
                    <StyleSuggestionModal
                        existingStyles={[post.style, ...suggestedStyles]}
                        onSelect={handleSuggest}
                        onClose={() => setIsModalOpen(false)}
                    />
                )}

            </div>
        </>
    );
}
