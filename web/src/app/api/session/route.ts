import { NextResponse } from 'next/server';
import { cookieOptions, origin, privateHeaders, sessionKey, sharedClient } from '@/supabase/shared';

export async function GET() {
    const client = await sharedClient();
    const {data:id, error} = await client.rpc('fg_id');
    const respond = (body:unknown,status=200) => NextResponse.json(body,{headers:privateHeaders,status});
    if (error) return respond(null,503);
    if (!id) return respond(null);
    const {data:user,error:failure} = await client.from('fg_users').select('username,avatar_url,bio').eq('id',id).maybeSingle();
    if (failure) return respond(null,503);
    return respond({id, username:user?.username || 'user_'+id.slice(0,8),
        avatar_url:user?.avatar_url, bio:user?.bio, is_placeholder_username:!user});
}
export async function POST(request:Request) {
    if(request.headers.get('origin')!==origin) return new Response(null,{status:403});
    const {error} = await (await sharedClient()).rpc('fg_logout');
    const res = new NextResponse(null,{status:error?503:204,headers:privateHeaders});
    res.cookies.set(sessionKey,'',{...cookieOptions,maxAge:0});
    return res;
}
