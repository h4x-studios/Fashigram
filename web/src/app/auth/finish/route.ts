import { NextRequest, NextResponse } from 'next/server';
import { cookieOptions, origin, privateHeaders, sessionKey, sharedClient } from '@/supabase/shared';

export async function GET(req: NextRequest) {
    const [state, verifier] = (req.cookies.get('__Host-fg-login')?.value || '').split('.');
    const args = req.nextUrl.searchParams;
    const code = args.get('code');
    const redirect = (path: string) => NextResponse.redirect(origin + path, {status:303,headers:privateHeaders});
    if (!state || args.get('state') !== state || !verifier || !code || !/^[a-f0-9-]{72}$/.test(code))
        return redirect('/auth/login?retry=1');
    const client = await sharedClient(true);
    const {data: token, error} = await client.rpc('fg_exchange',{code,verifier});
    const ok = !error && typeof token === 'string' && /^[a-f0-9-]{72}$/.test(token);
    const res = redirect(ok ? '/' : '/auth/login?retry=1');
    res.cookies.set('__Host-fg-login','',{...cookieOptions,maxAge:0});
    if (ok) res.cookies.set(sessionKey,token,{...cookieOptions,maxAge:604800});
    return res;
}
