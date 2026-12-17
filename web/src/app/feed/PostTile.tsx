import Link from "next/link";
import styles from "./PostTile.module.css";
import type { PostData } from "../demo-store";
import LookImage from "./LookImage";
import { StackIcon } from "../components/Icons";

export default function PostTile({ post }: { post: PostData }) {
    return (
        <Link href={`/post/${post.id}`} className={styles.tile}>
            <div className={styles.imageContainer}>
                <LookImage src={post.images[0]} alt={post.descriptions?.[0] || ""}
                    sizes="(min-width: 1100px) 320px, (min-width: 660px) 32vw, 46vw" />
                {post.images.length > 1 && <span className={styles.count} aria-label={`${post.images.length} photos`}>
                    <StackIcon /> {post.images.length}
                </span>}
            </div>
            <strong>{post.style}</strong>
            <span className={styles.meta}>@{post.username}
                {post.countryName && post.countryName !== "Everywhere" && ` · ${post.countryName}`}
            </span>
        </Link>
    );
}
