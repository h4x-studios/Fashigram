import { connectionHeaders, coordex, privateHeaders, sharedClient, snapEnabled } from '@/supabase/shared';

const uuid = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;
const headers = {...privateHeaders,'X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff'};
const unavailable = () => new Response('This credit is no longer available.', {status:404,headers});

export async function GET(req:Request, {params}:{params:Promise<{kind:string;ref:string}>}) {
    const {kind,ref}=await params;
    const choice=kind==='choice';
    if (!snapEnabled || !['piece','coord','choice','photo'].includes(kind) ||
        !(choice ? /^[a-f0-9]{64}$/.test(ref) : uuid.test(ref))) return unavailable();
    // Staging diagnostics correlate one failed request with a coarse stage.
    // Never log a credit reference, storage path, session, raw error or URL.
    let stage='resolve';
    const fail=()=>{
        if(process.env.FG_CREDIT_DIAGNOSTICS!=='1' || !(choice || kind==='photo')) return unavailable();
        const requestId=crypto.randomUUID();
        console.warn('fg.credit.preview',{requestId,stage,kind});
        const response=unavailable();
        response.headers.set('X-Request-Id',requestId);
        return response;
    };
    try {
        if (choice || kind==='photo') {
            // CoorDex alone checks the live credit and reads the approved private object.
            // Public photos never forward cookies, API keys or member credentials.
            const upstreamHeaders:Record<string,string>={Accept:'image/webp'};
            if (choice) {
                stage='choice-session';
                const session=(await connectionHeaders())['X-Fashigram-Session'];
                if (!session) return fail();
                upstreamHeaders['X-Fashigram-Session']=session;
            }
            stage='preview-request';
            const query=new URLSearchParams({[choice?'choice':'snap']:ref});
            const response=await fetch(coordex+'/api/shared-image/?'+query,{
                headers:upstreamHeaders,cache:'no-store',redirect:'error',
                signal:AbortSignal.timeout(12000),
            });
            stage='preview-response';
            if (response.status!==200 || response.headers.get('content-type')?.split(';')[0]!=='image/webp' ||
                !response.body) return fail();
            stage='preview-size';
            const max=2*1024*1024;
            if (Number(response.headers.get('content-length'))>max) return fail();
            const stream=response.body.getReader();
            const chunks:Uint8Array[]=[];
            let size=0;
            while (true) {
                const {value,done}=await stream.read();
                if (done) break;
                size+=value.byteLength;
                if (size>max) { await stream.cancel(); return fail(); }
                chunks.push(value);
            }
            stage='preview-format';
            const bytes=Buffer.concat(chunks);
            if (size<20 || bytes.toString('ascii',0,4)!=='RIFF' || bytes.toString('ascii',8,12)!=='WEBP' ||
                bytes.readUInt32LE(4)!==size-8) return fail();
            return new Response(new Uint8Array(bytes),{headers:{...headers,'Content-Type':'image/webp'}});
        }
        const client=await sharedClient(true);
        const {data,error}=await client.rpc('fg_resolve',{p_kind:kind,p_ref:ref});
        if (error || !data) return fail();
        if (kind==='coord' ? !/^[a-z0-9_-]{32,128}$/i.test(data.token) : !uuid.test(data.id)) return unavailable();
        const path=kind==='coord' ? '/coord/'+data.token+'/' :
            '/item/'+data.id+'/'+(data.coord ? '?snap='+ref : '');
        return new Response(null,{status:307,headers:{...headers,Location:coordex+path}});
    } catch { return fail(); }
}
