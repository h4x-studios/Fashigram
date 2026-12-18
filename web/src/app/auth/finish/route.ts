import { NextRequest, NextResponse } from 'next/server';
import { cookieOptions, requestOrigin, privateHeaders, sessionKey, sharedClient } from '@/supabase/shared';

export async function GET(req: NextRequest) {
    const origin = requestOrigin(req);
    if (!origin) return new Response(null, {status:403, headers:privateHeaders});
    const [state, verifier, intent] = (req.cookies.get('__Host-fg-login')?.value || '').split('.');
    const creating = intent === 'create';
    const retry = creating ? '/auth/login?retry=1&next=/create' : '/auth/login?retry=1';
    const args = req.nextUrl.searchParams;
    const code = args.get('code');
    const redirect = (path: string) => NextResponse.redirect(origin + path, {status:303,headers:privateHeaders});
    if (!state || args.get('state') !== state || !verifier || !code || !/^[a-f0-9-]{72}$/.test(code))
        return redirect(retry);
    const client = await sharedClient(true);
    const {data: token, error} = await client.rpc('fg_exchange',{code,verifier});
    const ok = !error && typeof token === 'string' && /^[a-f0-9-]{72}$/.test(token);
    const res = redirect(ok ? (creating ? '/create' : '/') : retry);
    res.cookies.set('__Host-fg-login','',{...cookieOptions,maxAge:0});
    if (ok) res.cookies.set(sessionKey,token,{...cookieOptions,maxAge:604800});
    return res;
}
