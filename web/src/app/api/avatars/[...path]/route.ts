import {sharedClient} from '@/supabase/shared';

const application = 'fashigram';
const headers = {'Cache-Control':'private, no-store'};
async function handler(req: Request, {params}:{params:Promise<{path:string[]}>}) {
    const [action, value, ...extra] = (await params).path;
    const write = req.method === 'POST';
    const fail = (status:number) => new Response(null,{status,headers});
    if (extra.length || (write && (action !== 'sharing' || req.headers.get('origin') !== 'https://fashigram.vercel.app'))) return fail(403);
    if (value && ['public','profile'].includes(action)) {
        const client = await sharedClient(true);
        if (value.length > 96 || (action==='public'&&!/^[a-f0-9-]{36}$/.test(value))) return fail(404);
        const result = action === 'public'
          ? await client.rpc('shared_avatar',{application,ref:value})
          : await client.rpc('profile_avatar',{application,handle:value});
        if (result.error) return fail(503);
        return result.data ? Response.json(result.data,{headers}) : fail(404);
    }
    if (value || !['active','sharing'].includes(action)) return fail(404);
    const client = await sharedClient();
    const expected = req.headers.get('X-App-Member');
    if (!expected || !/^[a-f0-9-]{36}$/.test(expected)) return fail(401);
    const form = write ? new URLSearchParams(await req.text()) : null;
    const {data,error} = await client.rpc('owner_avatar',{
        application,expected,read_settings:action==='sharing',visibility:form?.get('visibility') || null,
        on_profile:form?.has('on_profile') ? form.get('on_profile')==='true' : null
    });
    if (error) return fail(error.code==='PT401'?401:error.code==='PT409'?409:503);
    return Response.json(data,{headers});
}
export {handler as GET,handler as POST};
