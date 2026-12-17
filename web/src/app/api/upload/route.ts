import { connectionHeaders, coordex, origin, privateHeaders } from '@/supabase/shared';

export async function POST(req:Request) {
    if (req.headers.get('origin')!==origin) return new Response(null,{status:403});
    const token = (await connectionHeaders())['X-Fashigram-Session'];
    if (!token) return new Response(null,{status:401});
    const res = await fetch(coordex+'/api/fashigram-upload/',{
        method:'POST',cache:'no-store',redirect:'error',
        headers:{'X-Fashigram-Session':token,'Content-Type':'application/json'},
        body: JSON.stringify({type:(await req.json()).type})
    });
    if(!res.ok) return new Response(null,{status:res.status});
    return Response.json(await res.json(),{headers:privateHeaders});
}
