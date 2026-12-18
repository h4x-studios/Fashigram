import { coordex, privateHeaders, sharedClient, snapEnabled } from '@/supabase/shared';
import sharp from 'sharp';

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
        const client=await sharedClient(!choice);
        const {data,error}=await client.rpc('fg_resolve',{p_kind:kind==='photo'?'piece':kind,p_ref:ref});
        if (error || !data) return fail();
        if (choice || kind==='photo') {
            stage='image-reference';
            if (!uuid.test(data.image) || !uuid.test(data.id)) return fail();
            // Anonymous storage access only. The session header never goes to Storage.
            stage='image-lookup';
            const guest=await sharedClient(true);
            const {data:image,error:lookupError}=await guest.from('item_images').select('storage_path')
                .eq('id',data.image).eq('wardrobe_item_id',data.id).maybeSingle();
            if(lookupError) return fail();
            stage='image-mapping';
            const path=image?.storage_path;
            if (!path) return fail();
            stage='object-key';
            if (!/^[a-z0-9_./-]+$/i.test(path) || path.includes('..') || path.startsWith('/')) return fail();
            stage='storage-download';
            const {data:blob}=await guest.storage.from('wardrobe-items').download(path);
            if (!blob) return fail();
            stage='object-size';
            if (!blob.size || blob.size>15*1024*1024) return fail();
            stage='webp-transform';
            const thumb=await sharp(Buffer.from(await blob.arrayBuffer()),{limitInputPixels:40000000})
                .rotate().resize(480,480,{fit:'inside',withoutEnlargement:true}).webp().toBuffer();
            return new Response(new Uint8Array(thumb),{headers:{...headers,'Content-Type':'image/webp'}});
        }
        if (kind==='coord' ? !/^[a-z0-9_-]{32,128}$/i.test(data.token) : !uuid.test(data.id)) return unavailable();
        const path=kind==='coord' ? '/coord/'+data.token+'/' :
            '/item/'+data.id+'/'+(data.coord ? '?snap='+ref : '');
        return new Response(null,{status:307,headers:{...headers,Location:coordex+path}});
    } catch { return fail(); }
}
