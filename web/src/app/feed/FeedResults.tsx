"use client";

import { useState, useEffect } from "react";
import { demoStore, type PostData } from "../demo-store";
import styles from "../page.module.css";
import PostTile from "./PostTile";
import { rankTop } from "../../domain/feed";

export function LoadingGrid() {
  return (
    <>
      <span className={styles.srOnly} role="status">Loading looks…</span>
      {Array.from({ length: 6 }, (_, i) => <div key={i} aria-hidden="true" className={styles.skeleton} />)}
    </>
  );
}

export function FeedError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className={styles.emptyState} role="alert">
      <h2>Feed unavailable</h2>
      <p>We couldn’t load these looks. Your filters are still here.</p>
      <button type="button" onClick={onRetry}>Try again</button>
    </div>
  );
}

export function Tiles({ posts }: { posts: PostData[] }) {
  // Wait for the actual (possibly ranked) tiles before restoring. The loading
  // skeleton is usually too short for the browser's own scroll restoration.
  useEffect(() => {
    const anchor = window.history.state?.fgFeedAnchor;
    if (window.location.pathname !== '/' || !anchor || !Number.isFinite(anchor.top) ||
        !Number.isInteger(anchor.index) || anchor.index < 0) return;
    const frame = requestAnimationFrame(() => {
      if (window.location.pathname !== '/' || !window.history.state?.fgFeedAnchor) return;
      const tiles = document.querySelectorAll<HTMLAnchorElement>('main [data-feed-post]');
      const index = posts.findIndex(post => post.id === anchor.id);
      const target = tiles[index < 0 ? Math.min(anchor.index, tiles.length - 1) : index];
      if (!target) return;
      const offset = target.getBoundingClientRect().top - anchor.top;
      window.scrollBy(0, offset);
      target.focus({ preventScroll: true });
      const state = { ...window.history.state };
      delete state.fgFeedAnchor;
      window.history.replaceState(state, '');
    });
    return () => cancelAnimationFrame(frame);
  }, [posts]);

  return posts.map((post, index) => <PostTile key={post.id} post={post} index={index} />);
}

export function TopFeed({ posts }: { posts: PostData[] }) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ source: PostData[]; ranked: PostData[] | null }>();

  useEffect(() => {
    let current = true;
    const now = Date.now();
    Promise.all(posts.map(async post => [
      post.id, await demoStore.getVoteCountForStyle(post.id, post.style),
    ] as const))
      .then(entries => {
        const ranked = rankTop(posts, new Map(entries), now);
        if (current) setResult({ source: posts, ranked });
      })
      .catch(() => { if (current) setResult({ source: posts, ranked: null }); });
    return () => { current = false; };
  }, [posts, attempt]);

  if (result?.source !== posts) return <LoadingGrid />;
  if (!result.ranked) return <FeedError onRetry={() => { setResult(undefined); setAttempt(n => n + 1); }} />;
  return <Tiles posts={result.ranked} />;
}
