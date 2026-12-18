import { coordex, isTrustedWrite, requestOrigin, privateHeaders, sharedClient } from '@/supabase/shared';

export async function POST(req:Request) {
    if(!isTrustedWrite(req)) return new Response(null,{status:403});
    const {data:ticket,error}=await (await sharedClient()).rpc('fg_room_ticket');
    if(error||!ticket) return Response.redirect(requestOrigin(req)!+'/auth/login',303);
    return new Response(null,{status:303,headers:{...privateHeaders,Location:coordex+'/auth/open-room/?ticket='+encodeURIComponent(ticket)}});
}
