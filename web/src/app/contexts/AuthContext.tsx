"use client";
import { createContext, useContext, useEffect, useState, useRef, useCallback } from 'react';
import { discardDraft, reconcileDraft } from '../create/draft';
import { currentMember } from '@/supabase/config';

// Application specific user interface (merging Auth User + Profile Table)
export interface AppUser {
    id: string;
    email?: string;
    username: string; // From metadata or specific table
    avatar_url?: string;
    bio?: string;
    is_placeholder_username: boolean;
}

interface AuthContextType {
    user: AppUser | null;
    loading: boolean;
    signOut: () => Promise<void>;
    refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
    user: null,
    loading: true,
    signOut: async () => { },
    refreshProfile: async () => { }
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [user, setUser] = useState<AppUser | null>(null);
    const [loading, setLoading] = useState(true);

    const generation = useRef(0);
    const refreshProfile = useCallback(async () => {
        const current = ++generation.current;
        try {
            const next = await currentMember();
            if (current === generation.current) {
                reconcileDraft(next?.id);
                setUser(next);
            }
        } catch {
            if (current === generation.current) setUser(null);
        } finally {
            if (current === generation.current) setLoading(false);
        }
    }, []);

    useEffect(() => {
        const refresh = () => { void refreshProfile(); };
        refresh();
        window.addEventListener('pageshow', refresh);
        window.addEventListener('focus', refresh);
        return () => {
            window.removeEventListener('pageshow', refresh);
            window.removeEventListener('focus', refresh);
        };
    }, [refreshProfile]);

    async function signOut() {
        const res = await fetch('/api/session', {method:'POST'});
        if (!res.ok) throw Error('Unable to revoke your session. Please retry.');
        generation.current++;
        discardDraft();
        setUser(null);
    }

    return (
        <AuthContext.Provider value={{ user, loading, signOut, refreshProfile }}>
            {children}
        </AuthContext.Provider>
    );
}

export const useAuth = () => useContext(AuthContext);
