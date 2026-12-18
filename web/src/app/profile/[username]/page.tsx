"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import { demoStore, User, PostData } from "../../demo-store";
import { useAuth } from "../../contexts/AuthContext";
import ProfileView from "../ProfileView";
import styles from "../profile.module.css";

export default function Page({ params }: { params: Promise<{ username: string }> }) {
    const { username } = use(params);
    const router = useRouter();
    const { user: authUser, loading: authLoading } = useAuth();
    const ownPage = username.toLowerCase() === 'you';
    const target = ownPage ? authUser?.username : username;
    const [archive, setArchive] = useState<{ target: string; user: User | null; posts: PostData[] }>();

    useEffect(() => {
        if (ownPage && authLoading) return;
        if (!target || (ownPage && authUser?.is_placeholder_username)) {
            router.replace(target ? '/auth/setup' : '/auth/login');
            return;
        }
        let current = true;
        Promise.all([demoStore.getUser(target), demoStore.getPostsByUsername(target)])
            .then(([user, posts]) => { if (current) setArchive({ target, user, posts }); })
            .catch(() => { if (current) setArchive({ target, user: null, posts: [] }); });
        return () => { current = false; };
    }, [target, ownPage, authUser?.is_placeholder_username, authLoading, router]);

    if (!archive || archive.target !== target) {
        return (
            <div className={styles.centerMessage}>
                <p>Loading archive...</p>
            </div>
        );
    }

    const { user, posts } = archive;
    if (!user) {
        return (
            <div className={styles.container}>
                <div className={styles.centerMessage}>
                    <p>User not found.</p>
                    <button onClick={() => router.push('/')} style={{ textDecoration: 'underline' }}>
                        Return Home
                    </button>
                </div>
            </div>
        );
    }

    // A named URL always shows the visitor view, including to the account owner.
    const isOwner = ownPage && authUser?.id === user.id;
    return <ProfileView key={username} user={user} posts={posts} isOwner={isOwner} />;
}
