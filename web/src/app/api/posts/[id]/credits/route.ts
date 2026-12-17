import { sharedClient, origin, privateHeaders as headers, snapEnabled } from '@/supabase/shared';

type Context = {params:Promise<{id:string}>};
const uuid = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;
const fail = (status:number) => new Response(null,{status,headers});

export async function GET(req:Request, {params}:Context) {
    const {id} = await params;
    if (!snapEnabled || !uuid.test(id)) return fail(404);
    const edit = new URL(req.url).searchParams.get('edit')==='1';
    const client = await sharedClient(!edit);
    const {data,error} = await client.rpc('fg_credits',{p_post:id,p_edit:edit});
    if (error) return fail(error.code==='42501'?403:503);
    return Response.json(data,{headers});
}

export async function PUT(req:Request,{params}:Context) {
    const {id} = await params;
    if (!snapEnabled || !uuid.test(id)) return fail(404);
    if (req.headers.get('origin')!==origin) return fail(403);
    const text = await req.text();
    if (text.length > 65536) return fail(413);
    let body;
    try { body=JSON.parse(text); } catch { return fail(400); }
    if (!uuid.test(body?.key) || !Number.isSafeInteger(body.revision) || !Array.isArray(body.credits?.pieces))
        return fail(400);
    const {data,error} = await (await sharedClient()).rpc('fg_save_credits',{
        p_post:id,p_revision:body.revision,p_key:body.key,p_credits:body.credits
    });
    if (error) return fail(error.code==='42501'?403:error.code==='23505'?409:400);
    return Response.json({revision:data},{headers});
}
