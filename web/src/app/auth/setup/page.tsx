"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../../contexts/AuthContext";
import { supabase } from "../../../supabase/config";
import styles from "../auth.module.css";

function returningToCreate() {
    return new URLSearchParams(window.location.search).get('next') === '/create';
}

export default function SetupPage() {
    const { user, refreshProfile, loading: authLoading } = useAuth();
    const router = useRouter();
    const [username, setUsername] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!authLoading && !user) {
            router.replace(returningToCreate() ? "/auth/login?next=/create" : "/auth/login");
        }
    }, [user, authLoading, router]);

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();

        const cleanUsername = username.trim().toLowerCase();

        if (cleanUsername === 'you' || !/^[a-z0-9_][a-z0-9_.-]{2,31}$/.test(cleanUsername)) {
            setError("Use 3 to 32 letters, numbers, underscores, dots or hyphens. The name you is reserved.");
            return;
        }

        if (cleanUsername.startsWith("user_")) {
            setError("Username cannot start with 'user_'.");
            return;
        }

        setLoading(true);
        setError(null);

        try {
            // Check if username is taken in public.users
            const { data: existing, error: checkError } = await supabase
                .from('users')
                .select('id')
                .eq('username', cleanUsername);

            if (checkError) throw checkError;

            if (existing && existing.length > 0) {
                setError("Username is already taken.");
                setLoading(false);
                return;
            }

            const { error: updateError } = await supabase
                .from('users')
                .insert({ id: user?.id, username: cleanUsername });

            if (updateError) {
                setError(updateError.message);
            } else {
                await refreshProfile();
                router.replace(returningToCreate() ? "/create" : "/profile/you");
            }
        } catch (err) {
            setError("An unexpected error occurred.");
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    if (authLoading) return <div className={styles.container}>Loading...</div>;
    if (!user) return null;

    return (
        <main className={styles.container}>
            <section className={styles.card}>
                <h1 className={styles.logo}>Welcome to Fashigram!</h1>
                <p>
                    Choose a unique username to complete your account.
                </p>

                {error && <div role="alert" className={styles.error}>{error}</div>}

                <form onSubmit={handleSave} className={styles.form}>
                    <div className={styles.inputGroup}>
                        <label htmlFor="username">Username</label>
                        <input
                            id="username"
                            autoComplete="username"
                            type="text"
                            placeholder="Pick a username"
                            className={styles.input}
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            required
                            autoFocus
                        />
                    </div>
                    <button type="submit" className={styles.submitButton} disabled={loading}>
                        {loading ? 'Finalizing...' : 'Complete Account'}
                    </button>
                </form>
            </section>
        </main>
    );
}
