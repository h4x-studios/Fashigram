"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../../contexts/AuthContext";
import { supabase } from "../../../supabase/config";
import styles from "../auth.module.css";

export default function SetupPage() {
    const { user, refreshProfile, loading: authLoading } = useAuth();
    const router = useRouter();
    const [username, setUsername] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!authLoading && !user) {
            router.push("/auth/login");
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
                router.push("/profile/you");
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
        <div className={styles.container}>
            <div className={styles.card}>
                <h2 style={{ fontSize: '20px', fontWeight: 600, marginBottom: '16px', color: '#333' }}>
                    Welcome to Fashigram!
                </h2>
                <p style={{ marginBottom: '24px', color: '#666', fontSize: '15px', lineHeight: '1.5' }}>
                    Choose a unique username to complete your account.
                </p>

                {error && <div className={styles.error}>{error}</div>}

                <form onSubmit={handleSave} className={styles.form}>
                    <div className={styles.inputGroup}>
                        <input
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
            </div>
        </div>
    );
}
