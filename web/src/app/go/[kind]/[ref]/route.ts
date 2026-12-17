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
    try {
        const client=await sharedClient(!choice);
        const {data,error}=await client.rpc('fg_resolve',{p_kind:kind==='photo'?'piece':kind,p_ref:ref});
        if (error || !data) return unavailable();
        if (choice || kind==='photo') {
            if (!uuid.test(data.image) || !uuid.test(data.id)) return unavailable();
            // Anonymous storage access only. The session header never goes to Storage.
            const guest=await sharedClient(true);
            const {data:image}=await guest.from('item_images').select('storage_path')
                .eq('id',data.image).eq('wardrobe_item_id',data.id).maybeSingle();
            const path=image?.storage_path;
            if (!path || !/^[a-z0-9_./-]+$/i.test(path) || path.includes('..') || path.startsWith('/')) return unavailable();
            const {data:blob}=await guest.storage.from('wardrobe-items').download(path);
            if (!blob || blob.size>15*1024*1024) return unavailable();
            const thumb=await sharp(Buffer.from(await blob.arrayBuffer()),{limitInputPixels:40000000})
                .rotate().resize(480,480,{fit:'inside',withoutEnlargement:true}).webp().toBuffer();
            return new Response(new Uint8Array(thumb),{headers:{...headers,'Content-Type':'image/webp'}});
        }
        if (kind==='coord' ? !/^[a-z0-9_-]{32,128}$/i.test(data.token) : !uuid.test(data.id)) return unavailable();
        const path=kind==='coord' ? '/coord/'+data.token+'/' :
            '/item/'+data.id+'/'+(data.coord ? '?snap='+ref : '');
        return new Response(null,{status:307,headers:{...headers,Location:coordex+path}});
    } catch { return unavailable(); }
}
