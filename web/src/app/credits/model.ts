export type Pin = {photo:number; x:number; y:number; dx:number; dy:number};
export type Piece = {
    ref:string; name:string; category:string; image:boolean; label:string;
    inCoord?:boolean; pins:Pin[];
};
export type Credits = {
    pieces:Piece[];
    coord:{ref:string;title:string} | null;
    revision?:number;
};
export type Choice = Pick<Piece,'ref'|'name'|'category'|'image'> & {
    kind:'item'|'coord'; members?:string[];
};
export const empty:Credits = {pieces:[],coord:null};
export const enabled = process.env.NEXT_PUBLIC_SNAP_ENABLED === '1';
export const hasCredits = (value:Credits) => !!value.coord || value.pieces.length>0;
export const endpoint = (id:string) => '/api/posts/'+encodeURIComponent(id)+'/credits';

// Reindex only the pins. Removing a photo never removes its wardrobe credits.
export function remap(value:Credits, order:number[]) {
    return {...value,pieces:value.pieces.map(piece=>({...piece,pins:piece.pins
        .map(pin=>({...pin,photo:order.indexOf(pin.photo)})).filter(pin=>pin.photo>=0)}))};
}
export async function read<T>(url:string, signal:AbortSignal):Promise<T> {
    const response=await fetch(url,{signal,cache:'no-store'});
    if (!response.ok) throw Error(response.status===403?'membership':'unavailable');
    return response.json();
}

// Coordex renders SK as Skirt. The remaining public category codes are their own labels.
export const categoryName = (category:string) => category==='SK'?'Skirt':category;
