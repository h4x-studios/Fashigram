import { randomBytes, createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import { cookieOptions, coordex, origin, privateHeaders } from '@/supabase/shared';

export async function POST(req: Request) {
    if (req.headers.get('origin') !== origin) return new Response(null, {status:403});
    const state = randomBytes(32).toString('hex');
    const verifier = randomBytes(32).toString('hex');
    const challenge = createHash('sha256').update(verifier).digest('hex');
    const url = new URL(coordex + '/auth/fashigram/');
    url.search = new URLSearchParams({state, challenge}).toString();
    const res = NextResponse.redirect(url, {status:303, headers:privateHeaders});
    res.cookies.set('__Host-fg-login', state + '.' + verifier, {...cookieOptions,maxAge:600});
    return res;
}
