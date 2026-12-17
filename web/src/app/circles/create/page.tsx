"use client";

import { useRouter } from 'next/navigation';
import CircleAccess from '../CircleAccess';
import CircleIcon from '../../components/CircleIcon';
import { CreateCircleForm } from '../../components/CreateCircleModal';
import styles from '../circles.module.css';

export default function CreateCirclePage() {
    const router = useRouter();
    return (
        <main className={styles.container}>
            <h1 className={styles.title}><CircleIcon size={34} /> Create a circle</h1>
            <CircleAccess>{userId => (
                <div className={styles.card}>
                    <CreateCircleForm userId={userId} onCreated={id => router.push(`/circles/${id}`)} />
                </div>
            )}</CircleAccess>
        </main>
    );
}
