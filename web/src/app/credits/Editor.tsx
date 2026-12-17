"use client";

import Image from "next/image";
import { useEffect, useState, useRef } from "react";
import { categoryName, empty, endpoint, hasCredits, read, type Choice, type Credits, type Piece, type Pin } from "./model";
import s from "./Editor.module.css";

type Props = {
    id?:string;
    images:string[];
    initial?:Credits;
    onSave:(value:Credits)=>void;
    onClose:()=>void;
};

function PinEditor({images,piece,onChange}:{images:string[];piece:Piece;onChange:(pins:Pin[])=>void}) {
    const [photo,setPhoto]=useState(0);
    const current=piece.pins.find(p=>p.photo===photo);
    const others=piece.pins.filter(p=>p.photo!==photo);
    function place(x:number,y:number) {
        const clamp=(v:number)=>Math.max(0,Math.min(1,v));
        const dx=Math.min(.88,Math.max(.12,x+(x<.5?-.18:.18)));
        const dy=Math.min(.88,Math.max(.12,y-.04));
        onChange([...others,{photo,x:clamp(x),y:clamp(y),dx,dy}]);
    }
    return <div className={s.placement}>
        {images.length>1 && <div className={s.row}>{images.map((_,i)=>
            <button type="button" key={i} aria-pressed={photo===i} onClick={()=>setPhoto(i)}>Photo {i+1}</button>)}</div>}
        <p>Tap the piece in the photo, or use the arrow keys to move the pin.</p>
        <button type="button" aria-label={'Position '+piece.label} className={s.canvas}
            onKeyDown={e=>{
                const dx=Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft');
                const dy=Number(e.key==='ArrowDown')-Number(e.key==='ArrowUp');
                if (dx || dy) {e.preventDefault();place((current?.x??.5)+dx*.02,(current?.y??.5)+dy*.02);}
            }}
            onClick={e=>{
                const box=e.currentTarget.getBoundingClientRect();
                if (!e.detail) place(.5,.5);
                else place((e.clientX-box.left)/box.width,(e.clientY-box.top)/box.height);
            }}>
            <Image unoptimized src={images[photo]} alt="" width={500} height={640}/>
            {current && <span style={{left:current.x*100+'%',top:current.y*100+'%'}}/>}
        </button>
        {current && <button type="button" onClick={()=>onChange(others)}>Remove pin</button>}
    </div>;
}

export default function Editor({id,images,initial=empty,onSave,onClose}:Props) {
    const dialog=useRef<HTMLDialogElement>(null);
    const [draft,setDraft]=useState(initial);
    const [choices,setChoices]=useState<Choice[]>([]);
    const [query,setQuery]=useState('');
    const [skip,setSkip]=useState(0);
    const [loading,setLoading]=useState(true);
    const [loaded,setLoaded]=useState(!id);
    const [review,setReview]=useState(false);
    const [pin,setPin]=useState('');
    const [notice,setNotice]=useState('');
    const [busy,setBusy]=useState(false);
    const [failed,setFailed]=useState(false);
    const [retry,reload]=useState(0);
    const request=useRef({body:'',key:''});
    const {pieces,coord}=draft;
    const selected=choices.find(choice=>choice.ref===coord?.ref);

    useEffect(()=>{
        const d=dialog.current!;
        const overflow=document.body.style.overflow;
        document.body.style.overflow='hidden';
        d.showModal();
        return ()=>{d.close();document.body.style.overflow=overflow;};
    },[]);

    useEffect(()=>{
        const controller=new AbortController();
        const timer=setTimeout(async()=>{
            try {
                const [options,existing]=await Promise.all([
                    read<Choice[]>('/api/credits/picker?q='+encodeURIComponent(query)+'&skip='+skip,controller.signal),
                    id && !loaded ? read<Credits>(endpoint(id)+'?edit=1',controller.signal) : null
                ]);
                if (controller.signal.aborted) return;
                if (existing) {setDraft(existing);setLoaded(true);}
                setChoices(options);
                setFailed(false);
            } catch(error) {
                if (controller.signal.aborted) return;
                setFailed(true);
                setNotice(error instanceof Error && error.message==='membership'
                    ? 'Sign in to both apps and enable your public Coordex closet to link pieces.'
                    : 'Couldn’t load your wardrobe. Try again.');
            } finally { if (!controller.signal.aborted) setLoading(false); }
        },150);
        return ()=>{controller.abort();clearTimeout(timer);};
    },[id,loaded,query,skip,retry]);

    function change(patch:Partial<Credits>) {
        setNotice('');
        setDraft({...draft,...patch});
    }
    function replace(index:number,fields:Partial<Piece>) {
        change({pieces:pieces.map((p,i)=>index===i?{...p,...fields}:p)});
    }
    function move(index:number,offset:number) {
        const copy=pieces.slice();
        copy.splice(index+offset,0,...copy.splice(index,1));
        change({pieces:copy});
    }
    function toggle(c:Choice,checked:boolean) {
        if (c.kind==='coord') {
            change({coord:checked?{ref:c.ref,title:c.name}:null});
            return;
        }
        change({pieces:checked?[...pieces,{ref:c.ref,name:c.name,category:c.category,
            image:c.image,label:c.name.slice(0,56),pins:[]}]:pieces.filter(p=>p.ref!==c.ref)});
    }
    async function apply() {
        if (!id) {onSave(draft);return;}
        if (busy) return;
        const body=JSON.stringify(draft);
        if (request.current.body!==body) request.current={body,key:crypto.randomUUID()};
        setBusy(true);
        try {
            const res=await fetch(endpoint(id),{method:'PUT',headers:{'Content-Type':'application/json'},
                body:JSON.stringify({credits:draft,revision:draft.revision,key:request.current.key})});
            if (!res.ok) {
                setNotice(res.status===409?'This look or its wardrobe changed. Reopen the editor to review the latest version.'
                    :'Couldn’t save. Check your session and review the selected pieces.');
                return;
            }
            onSave(draft);
        } catch {setNotice('Unable to confirm the save. Try again.');}
        finally {setBusy(false);}
    }
    function step(next:boolean) {
        setReview(next);
        dialog.current?.scrollTo(0,0);
        dialog.current?.querySelector('h2')?.focus();
    }
    return <dialog ref={dialog} aria-labelledby="credits-editor" className={s.editor}
        onCancel={e=>{if (busy) e.preventDefault();else onClose();}}>
        <header className={s.row}>
            <h2 id="credits-editor" tabIndex={-1}>{review?'Reader preview':'What I wore'}</h2>
            <button type="button" disabled={busy} onClick={onClose}>Cancel</button>
        </header>
        {review ? <>
            <p>{hasCredits(draft)?'These public links connect your Fashigram post to your Coordex wardrobe.':'This look will have no wardrobe links.'}</p>
            {coord && <p>Coordinate name <strong>{coord.title}</strong>. Readers can see the entire published coordinate, including items omitted below.</p>}
            {pieces.map((p,n)=><div className={s.choice} key={p.ref}>
                {p.image && <Image unoptimized src={'/go/choice/'+p.ref} alt="" width={54} height={54}/>}
                <div><strong>{n+1} · {p.label}</strong><p>{p.name} · {categoryName(p.category)}</p>
                    {p.pins.length>0 && <small>Pinned on photo {p.pins.map(marker=>marker.photo+1).join(', ')}</small>}</div>
            </div>)}
        </> : <>
            <p>Choose public pieces from your Coordex wardrobe. Linking an entire published coordinate is optional.</p>
            <input type="search" aria-label="Search wardrobe" placeholder="Search pieces and coordinates"
                maxLength={80} value={query} onChange={e=>{setQuery(e.target.value);setSkip(0);setLoading(true);setNotice('');}}/>
            <div className={s.results}>
                {loading ? <p role="status">Loading wardrobe…</p> : !failed && <>
                    {!choices.length && <p>No eligible pieces or published coordinates found.</p>}
                    {choices.slice(0,30).map(c=><label key={c.ref} className={s.choice}>
                        <input type="checkbox" checked={c.kind==='coord'?coord?.ref===c.ref:pieces.some(p=>p.ref===c.ref)}
                            onChange={e=>toggle(c,e.target.checked)}/>
                        {c.image && <Image unoptimized src={'/go/choice/'+c.ref} alt="" width={42} height={42}/>}
                        <span>{c.name}<small>{c.kind==='coord'?'Link full coordinate · '+c.members?.length+' pieces':
                            categoryName(c.category)+(selected?.members?.includes(c.ref)?' · In this coordinate':'')}</small></span>
                    </label>)}
                    {(skip>0 || choices.length>30) && <div className={s.row}>
                        <button type="button" disabled={!skip} onClick={()=>{setLoading(true);setSkip(skip-30);}}>Previous</button>
                        <button type="button" disabled={choices.length<=30} onClick={()=>{setLoading(true);setSkip(skip+30);}}>Next</button>
                    </div>}
                </>}
            </div>
            {failed && <button type="button" onClick={()=>{setLoading(true);setNotice('');reload(n=>n+1);}}>Retry wardrobe</button>}
            {coord && <div className={s.row}><strong>Coordinate · {coord.title}</strong>
                <button type="button" onClick={()=>change({coord:null})}>Unlink</button></div>}
            {pieces.map((p,n)=><section key={p.ref} className={s.part}>
                <label>{n+1} · {p.name}<input aria-label={'Label for '+p.name} maxLength={56}
                    value={p.label} onChange={e=>replace(n,{label:e.target.value})}/></label>
                <div className={s.row}>
                    <button type="button" onClick={()=>setPin(pin===p.ref?'':p.ref)}>{pin===p.ref?'Done':p.pins.length?'Edit pins':'Pin to photo'}</button>
                    <button type="button" disabled={!n} aria-label={'Move '+p.name+' up'} onClick={()=>move(n,-1)}>↑</button>
                    <button type="button" disabled={n===pieces.length-1} aria-label={'Move '+p.name+' down'} onClick={()=>move(n,1)}>↓</button>
                    <button type="button" onClick={()=>change({pieces:pieces.filter(row=>row.ref!==p.ref)})}>Remove</button>
                </div>
                {pin===p.ref && <PinEditor images={images} piece={p} onChange={pins=>replace(n,{pins})}/>}
            </section>)}
        </>}
        <footer>
            {notice && <p role="alert">{notice}</p>}
            <div className={s.row}>
                {review && <button type="button" disabled={busy} onClick={()=>step(false)}>Back</button>}
                <button className={s.primary} type="button" disabled={!loaded||busy||loading||failed||pieces.some(p=>!p.label.trim())}
                    onClick={()=>review?void apply():step(true)}>{busy?'Saving…':review?(id?'Save credits':'Use these credits'):'Review credits'}</button>
            </div>
        </footer>
    </dialog>;
}
