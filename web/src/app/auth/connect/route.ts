import { randomBytes, createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import { cookieOptions, coordex, isTrustedWrite, requestOrigin, privateHeaders } from '@/supabase/shared';

export async function POST(req: Request) {
    if (!isTrustedWrite(req)) return new Response(null, {status:403});
    const state = randomBytes(32).toString('hex');
    const verifier = randomBytes(32).toString('hex');
    const challenge = createHash('sha256').update(verifier).digest('hex');
    const url = new URL(coordex + '/auth/fashigram/');
    url.search = new URLSearchParams({state, challenge, ...(requestOrigin(req) === 'https://fashigram.com' ? {site:'custom'} : {})}).toString();
    const res = NextResponse.redirect(url, {status:303, headers:privateHeaders});
    // Bind the single supported return destination to this login attempt.
    const intent = new URL(req.url).searchParams.get('next') === '/create' ? '.create' : '';
    res.cookies.set('__Host-fg-login', state + '.' + verifier + intent, {...cookieOptions,maxAge:600});
    return res;
}
