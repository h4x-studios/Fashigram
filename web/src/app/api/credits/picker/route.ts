import { sharedClient, privateHeaders, snapEnabled } from '@/supabase/shared';

export async function GET(req: Request) {
    const headers = privateHeaders;
    if (!snapEnabled) return new Response(null, {status:404,headers});
    const params = new URL(req.url).searchParams;
    const q = params.get('q')?.trim() || '';
    const skip = Number(params.get('skip') || 0);
    if (!Number.isSafeInteger(skip) || skip < 0 || skip > 100000 || q.length > 80)
        return new Response(null, {status:400,headers});
    const { data, error } = await (await sharedClient()).rpc('fg_picker', {p_q:q, p_skip:skip});
    if (error) return new Response(null,{status:error.code==='42501'?403:503,headers});
    return Response.json(data, {headers});
}
