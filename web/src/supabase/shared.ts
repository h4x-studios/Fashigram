import 'server-only';
import { cookies } from 'next/headers';
import { createClient } from '@supabase/supabase-js';

export const origin = 'https://fashigram.vercel.app';
export const coordex = 'https://co-or.de/x';
export const sessionKey = '__Host-fg';
export const cookieOptions = { secure: true, httpOnly: true, sameSite: 'lax' as const, path: '/' };
export const privateHeaders = { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' };
export const project = 'https://wrxxqwmljysyxgrnlclo.supabase.co';
export function apiKey() {
    const key = process.env.FASHIGRAM_PUBLISHABLE_KEY;
    if (!key?.startsWith('sb_publishable_')) throw Error('Shared login configuration missing');
    return key;
}
export async function connectionHeaders(publicOnly = false) {
    const token = publicOnly ? undefined : (await cookies()).get(sessionKey)?.value;
    const headers: Record<string, string> = { apikey: apiKey() };
    if (token && /^[a-f0-9-]{72}$/.test(token)) headers['X-Fashigram-Session'] = token;
    return headers;
}
export async function sharedClient(publicOnly = false) {
    const headers = await connectionHeaders(publicOnly);
    return createClient(project, apiKey(), {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
        global: { headers }
    });
}
