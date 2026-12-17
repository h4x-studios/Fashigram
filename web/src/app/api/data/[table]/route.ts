import { connectionHeaders, origin, privateHeaders, project } from '@/supabase/shared';

const tables = new Set(['users','posts','post_images','post_genre_votes','circles','circle_members','spotlight_entries']);
async function relay(req:Request, {params}:{params:Promise<{table:string}>}) {
    const {table} = await params;
    if (!tables.has(table)) return new Response(null,{status:404});
    const write = req.method!=='GET' && req.method!=='HEAD';
    if (write && req.headers.get('origin')!==origin) return new Response(null,{status:403});
    const headers = new Headers(await connectionHeaders());
    for (const name of ['accept','prefer','range','range-unit','content-type']) {
        const value = req.headers.get(name);
        if (value) headers.set(name,value);
    }
    const body = write ? await req.text() : undefined;
    if (body && body.length>65536) return new Response(null,{status:413});
    const url = new URL('/rest/v1/fg_'+table,project);
    url.search = new URL(req.url).search;
    const response = await fetch(url,{method:req.method, headers, body:body||undefined, cache:'no-store', redirect:'error'});
    const outgoing = new Headers(privateHeaders);
    for (const name of ['content-range','content-type','preference-applied']) {
        const value = response.headers.get(name);
        if(value) outgoing.set(name,value);
    }
    return new Response(response.body,{status:response.status,headers:outgoing});
}
export {relay as GET,relay as HEAD,relay as POST,relay as PATCH,relay as DELETE};
