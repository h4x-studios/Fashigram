"use client";

import { useState, useEffect } from "react";
import { demoStore, type PostData } from "../demo-store";
import styles from "../page.module.css";
import PostTile from "./PostTile";

async function calculateTopScore(post: PostData, now: number) {
  const declaredVotes = await demoStore.getVoteCountForStyle(post.id, post.style);
  const hoursOld = Math.max(0, now - Date.parse(post.createdAt)) / 3_600_000;
  return declaredVotes * (1 / Math.log10(hoursOld + 10));
}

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
  return posts.map(post => <PostTile key={post.id} post={post} />);
}

export function TopFeed({ posts }: { posts: PostData[] }) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ source: PostData[]; ranked: PostData[] | null }>();

  useEffect(() => {
    let current = true;
    const now = Date.now();
    Promise.all(posts.map(async post => ({ post, score: await calculateTopScore(post, now) })))
      .then(scores => {
        const ranked = scores.sort((a, b) => b.score - a.score || Date.parse(b.post.createdAt) - Date.parse(a.post.createdAt)).map(entry => entry.post);
        if (current) setResult({ source: posts, ranked });
      })
      .catch(() => { if (current) setResult({ source: posts, ranked: null }); });
    return () => { current = false; };
  }, [posts, attempt]);

  if (result?.source !== posts) return <LoadingGrid />;
  if (!result.ranked) return <FeedError onRetry={() => { setResult(undefined); setAttempt(n => n + 1); }} />;
  return <Tiles posts={result.ranked} />;
}
