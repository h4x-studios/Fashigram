import LookImage from "../feed/LookImage";
import Link from "next/link";
import styles from "./profile.module.css";
import type { PostData } from "../demo-store";
import { postPath } from "../paths";

export default function ProfilePostTile({ post }: { post: PostData }) {
    return (
        <Link href={postPath(post)} className={styles.tile}>
            <LookImage src={post.images[0]} alt={post.descriptions?.[0] || `${post.style} by @${post.username}`} sizes="(min-width: 840px) 264px, 31vw" />
        </Link>
    );
}
