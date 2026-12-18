import 'server-only';
import { cookies } from 'next/headers';
import { createClient } from '@supabase/supabase-js';

// Local integration uses a disposable HTTP adapter with synthetic sessions only.
export const snapLab = !process.env.VERCEL && process.env.FASHIGRAM_SNAP_LAB === '1';
export const snapEnabled = process.env.NEXT_PUBLIC_SNAP_ENABLED === '1';
export const origin = snapLab ? 'http://127.0.0.1:3271' : 'https://fashigram.com';
const allowedOrigins = new Set(snapLab ? [origin] : [origin, 'https://fashigram.vercel.app']);
export function requestOrigin(req: Request) {
    const target = new URL(req.url).origin;
    // NextURL normalizes loopback IPs to localhost. Keep the lab cookie and
    // callback on the browser's original host, with the same exact write check.
    if (snapLab && target === 'http://localhost:3271' && req.headers.get('host') === '127.0.0.1:3271') return origin;
    return allowedOrigins.has(target) ? target : null;
}
export function isTrustedWrite(req: Request) {
    const target = requestOrigin(req);
    return target !== null && req.headers.get('origin') === target;
}
export const coordex = snapLab ? 'http://localhost:3272/x' : 'https://co-or.de/x';
export const sessionKey = '__Host-fg';
export const cookieOptions = { secure: true, httpOnly: true, sameSite: 'lax' as const, path: '/' };
export const privateHeaders = { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' };
export const project = snapLab ? 'http://127.0.0.1:3273' : 'https://wrxxqwmljysyxgrnlclo.supabase.co';
export function apiKey() {
    if (snapLab) return 'sb_publishable_local_only';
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
