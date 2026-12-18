import Link from "next/link";
import styles from "./PostTile.module.css";
import type { PostData } from "../demo-store";
import LookImage from "./LookImage";
import { StackIcon } from "../components/Icons";
import { postPath, profilePath } from "../paths";

export default function PostTile({ post, index }: { post: PostData; index?: number }) {
    return (
        <article className={styles.tile}>
            <Link href={postPath(post)} data-feed-post={post.id}
                onClick={event => {
                    if (index === undefined || window.location.pathname !== '/' || event.defaultPrevented || event.button !== 0 ||
                        event.metaKey || event.altKey || event.ctrlKey || event.shiftKey) return;
                    const top = event.currentTarget.getBoundingClientRect().top;
                    window.history.replaceState({
                        ...window.history.state, fgFeedAnchor: { id: post.id, index, top },
                    }, '');
                }}>
                <div className={styles.imageContainer}>
                    <LookImage src={post.images[0]} alt={post.descriptions?.[0] || ""}
                        sizes="(min-width: 1100px) 320px, (min-width: 660px) 32vw, 46vw" />
                    {post.images.length > 1 && <span className={styles.count} aria-label={`${post.images.length} photos`}>
                        <StackIcon /> {post.images.length}
                    </span>}
                </div>
                <strong>{post.style}</strong>
            </Link>
            <div className={styles.meta}>
                <Link href={profilePath(post.username)}>@{post.username}</Link>
                {post.countryName && post.countryName !== "Everywhere" && ` · ${post.countryName}`}
            </div>
        </article>
    );
}
