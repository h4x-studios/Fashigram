"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import Image from 'next/image';
import { profilePath } from '../paths';
import type { PostData } from '../types';
import Gallery from '../post/Gallery';
import { ChevronRightIcon, ArrowLeftIcon } from '../components/Icons';
import { categoryName, empty, endpoint, hasCredits, type Credits, type Piece } from './model';
import Editor from './Editor';
import s from './Snap.module.css';

type Interruption = 'offline' | 'retrying';

function Recovery({state,retry}:{state:Interruption;retry:()=>void}) {
    return <div className={s.recovery}>
        <p role="status">{state==='retrying'?'Checking outfit credits...':'Could not load outfit credits.'}</p>
        <button type="button" disabled={state==='retrying'} onClick={retry}>Retry credits</button>
    </div>;
}

function Photo({src,alt,retry}:{src:string;alt:string;retry?:()=>void}) {
    const [failed,setFailed]=useState(false);
    return failed ? <span className={s.missing}>
        Photo unavailable
        {retry && <button type="button" className={s.retryPhoto} onClick={retry}>Retry photo</button>}
    </span> :
        <Image src={src} unoptimized fill alt={alt} style={{objectFit:'contain'}} onError={()=>setFailed(true)} />;
}
function Title({name}:{name:string}) {
    return <span className={s.coordName}><small>Coordinate name</small><strong>{name}</strong></span>;
}
function NumberMark({n}:{n:number}) {
    return <span className={s.num}>{n+1}</span>;
}

// Keep dots attached to the garment. Nudge overlapping numbers to the nearest
// free 44px target. On a crowded crop the ordered caption remains available.
function Pins({items,render}:{items:{piece:Piece;n:number;pin:Piece['pins'][number]}[];
    render:(p:Piece,n:number,left:number,top:number)=>ReactNode}) {
    const box=useRef<HTMLDivElement>(null);
    const [size,setSize]=useState({width:0,height:0});
    useEffect(()=>{
        const observer=new ResizeObserver(([entry])=>setSize(entry.contentRect));
        observer.observe(box.current!);
        return ()=>observer.disconnect();
    },[]);
    const {width,height}=size;
    const spots:{left:number;top:number}[]=[];
    const visible=items.flatMap(({piece,n,pin})=>{
        for (const [x,y] of [[0,0],[0,1],[0,-1],[1,0],[-1,0],[1,-1],[-1,1],[1,1],[-1,-1]]) {
            const left=Math.max(22, Math.min(width-22,pin.dx*width+x*45));
            const top=Math.max(22, Math.min(height-22,pin.dy*height+y*45));
            if (width<44 || height<44 || (left>width-102 && top>height-64) ||
                spots.some(a=>Math.abs(a.left-left)<44 && Math.abs(a.top-top)<44)) continue;
            spots.push({left,top});
            return [{piece,n,pin,left,top}];
        }
        return [];
    });
    return <div ref={box} className={s.pins}>
        <svg aria-hidden="true">{visible.map(({piece,pin,left,top})=>
            <line key={piece.ref} x1={pin.x*width} y1={pin.y*height} x2={left} y2={top}/>)}</svg>
        {visible.map(({piece,pin,n,left,top})=><span key={piece.ref}>
            <span className={s.dot} style={{left:pin.x*100+'%',top:pin.y*100+'%'}}/>
            {render(piece,n,left,top)}
        </span>)}
    </div>;
}

function LookDialog({data,post,active,setActive,close,interruption,retry,openerId,regionId}:{
    data:Credits;post:PostData;active:string|null;setActive:(value:string|null)=>void;
    close:()=>void;interruption?:Interruption;retry:()=>void;openerId:string;regionId:string;
}) {
    const ref=useRef<HTMLDialogElement>(null);
    const pages=useRef<HTMLDivElement>(null);
    const closeButton=useRef<HTMLButtonElement>(null);
    const {pieces,coord}=data;
    const [ratio,setRatio]=useState(0);
    const index=pieces.findIndex(p=>p.ref===active);
    const piece=pieces[index];
    const pin=piece?.pins[0];
    const photo=post.images[pin?.photo ?? 0];
    const turn=(delta:number)=>setActive(pieces[(index+delta+pieces.length)%pieces.length].ref);
    const destination=piece ? '/go/piece/'+piece.ref : coord && '/go/coord/'+coord.ref;
    const focus=useRef<string|null>(null);

    useEffect(()=>{
        const d=ref.current!;
        // A failed refresh removes old credit controls. Look up their replacements on close.
        const overflow=document.body.style.overflow;
        d.showModal();
        document.body.style.overflow='hidden';
        return ()=>{
            d.close();
            document.body.style.overflow=overflow;
            const trigger=document.getElementById(openerId)
                ?? document.getElementById(regionId+'-all')
                ?? document.getElementById(regionId)?.querySelector('button');
            trigger?.focus({preventScroll:true});
        };
    },[openerId,regionId]);
    useEffect(()=>{
        if (!ref.current?.contains(document.activeElement)) closeButton.current?.focus({preventScroll:true});
    },[interruption]);
    useEffect(()=>{
        pages.current?.scrollTo(0,0);
        if (focus.current) ref.current?.querySelector<HTMLElement>(focus.current)?.focus();
        focus.current=null;
    },[active]);
    const all=()=>{focus.current='[data-idx="'+index+'"]';setActive(null);};

    return <dialog ref={ref} aria-labelledby="outfit-title" className={s.wardrobe} onCancel={close}
        onClick={event=>{if(event.target===event.currentTarget) close();}}
        onKeyDown={e=>{
            if (!piece || !['ArrowLeft','ArrowRight'].includes(e.key)) return;
            e.preventDefault();
            turn(e.key==='ArrowRight'?1:-1);
        }}>
        <div className={s.modalLayout}>
            <div className={s.portrait} onLoadCapture={e=>{
                const img=e.target;
                if (img instanceof HTMLImageElement && img.naturalHeight) setRatio(img.naturalWidth/img.naturalHeight);
            }}>
                <Photo key={photo} src={photo} alt={'Look by @'+post.username}/>
                {pin && ratio>0 && <div aria-hidden="true" className={s.spot}
                    style={{aspectRatio:ratio,width:'min(100cqw, '+100*ratio+'cqh)'}}>
                    <span style={{left:pin.x*100+'%',top:pin.y*100+'%'}}><NumberMark n={index}/></span>
                </div>}
            </div>
            <div className={s.catalogue}>
                <header className={s.bookTop}>
                    <div><h2 className={s.lookTitle} id="outfit-title">What I wore</h2>
                        <p className={s.bookNotes}><a href={profilePath(post.username)}>@{post.username}</a>{pieces.length>0 && ' · '+pieces.length+(pieces.length===1?' piece':' pieces')}</p></div>
                    <button ref={closeButton} type="button" className={s.closeBook} aria-label="Close outfit" onClick={close}>×</button>
                </header>
                <div className={s.bookPages} ref={pages}>
                    {interruption ? <Recovery state={interruption} retry={retry}/> :
                    piece ? <div className={s.pieceView}>
                        <div className={s.turn}>
                            <button type="button" disabled={pieces.length<2} aria-label="Previous piece" onClick={()=>turn(-1)}><ArrowLeftIcon/></button>
                            <div className={s.product}>{piece.image ? <Photo key={piece.ref} src={'/go/photo/'+piece.ref} alt={piece.name} retry={retry}/> : <span>{categoryName(piece.category)}</span>}</div>
                            <button type="button" disabled={pieces.length<2} aria-label="Next piece" onClick={()=>turn(1)}><ChevronRightIcon/></button>
                        </div>
                        <div className={s.itemText} aria-live="polite">
                            <small className={s.itemKind}>{String(index+1).padStart(2,'0')} / {String(pieces.length).padStart(2,'0')} · {categoryName(piece.category)}</small>
                            <h3 className={s.itemName}>{piece.name}</h3>
                            {piece.label!==piece.name && <p>{piece.label}</p>}
                        </div>
                        <button type="button" className={s.allPieces} data-all onClick={all}><ArrowLeftIcon/> All pieces</button>
                    </div> : <div className={s.overview}>
                        {pieces.length ? <ol className={s.tiles}>{pieces.map((p,n)=><li key={p.ref}>
                            <button type="button" className={s.tile} data-idx={n}
                                onClick={()=>{focus.current='[data-all]'; setActive(p.ref);}}>
                                <span className={s.art}>{p.image ? <Photo src={'/go/photo/'+p.ref} alt=""/> : categoryName(p.category)}<NumberMark n={n}/></span>
                                <span>{p.label}</span>
                            </button>
                        </li>)}</ol> : <div className={s.coordOnly}><Photo src={photo} alt={post.style}/></div>}
                    </div>}
                </div>
                {destination && <footer className={s.bookFoot}>
                    {coord && (!piece ? <Title name={coord.title}/> : piece.inCoord &&
                        <button type="button" className={s.wornIn} onClick={all}><Title name={coord.title}/></button>)}
                    <a className={s.openItem} href={destination} target="_blank" rel="noopener noreferrer">
                        {piece?'View item in Coordex':'View in Coordex'} <span aria-hidden="true">↗</span>
                    </a>
                </footer>}
            </div>
        </div>
    </dialog>;
}

export default function Snap({post,owner}:{post:PostData;owner:boolean}) {
    const [data,setData]=useState<Credits>(empty);
    const [reload,setReload]=useState(0);
    const regionId=useId();
    const [openerId,setOpenerId]=useState('');
    const [interruption,setInterruption]=useState<Interruption>();
    const retry=()=>{
        // Reconfirm visibility before requesting any thumbnail again.
        setData(empty);
        setInterruption('retrying');
        setReload(n=>n+1);
    };
    const [editing,setEditing]=useState(false);
    const [active,setActive]=useState<string|null|undefined>();
    const [highlight,setHighlight]=useState('');
    const [numbers,setNumbers]=useState(true);
    const [index,setIndex]=useState(0);
    const {pieces,coord}=data;

    useEffect(()=>{
        let pending:AbortController|undefined;
        const refresh=async()=>{
            if(document.hidden) return;
            pending?.abort();
            const request=pending=new AbortController();
            const timeout=window.setTimeout(()=>request.abort(),15000);
            try {
                const response=await fetch(endpoint(post.id),{signal:request.signal,cache:'no-store'});
                const unavailable=[401,403,404,410].includes(response.status);
                if (!response.ok && !unavailable) throw Error('refresh');
                const result:Credits=unavailable ? empty : await response.json();
                if (!Array.isArray(result?.pieces)) throw Error('refresh');
                if (pending!==request) return;
                setInterruption(undefined);
                setData(result);
                setActive(prev=>!hasCredits(result) || (prev && !result.pieces.some(p=>p.ref===prev)) ? undefined : prev);
            } catch {
                if (pending!==request) return;
                // Retain only the open sheet and selected reference. Drop names, pins,
                // links and photos until the server confirms that they remain public.
                setData(empty);
                setInterruption('offline');
            } finally {
                window.clearTimeout(timeout);
                if(pending===request) pending=undefined;
            }
        };
        void refresh();
        const timer=setInterval(refresh,30000);
        window.addEventListener('pageshow',refresh);
        window.addEventListener('focus',refresh);
        document.addEventListener('visibilitychange',refresh);
        return ()=>{
            pending?.abort();pending=undefined;clearInterval(timer);
            window.removeEventListener('pageshow',refresh);
            window.removeEventListener('focus',refresh);
            document.removeEventListener('visibilitychange',refresh);
        };
    },[post.id,reload]);

    const trigger=(key:string,value:string|null)=>{
        const id=regionId+'-'+key;
        return {id,'aria-haspopup':'dialog' as const,onClick:()=>{setOpenerId(id);setActive(value);}};
    };
    const control=(p:Piece,source:'pin'|'list')=>({
        ...trigger(source+'-'+p.ref,p.ref),
        onMouseEnter:()=>setHighlight(p.ref), onMouseLeave:()=>setHighlight(''),
        onFocus:()=>setHighlight(p.ref),onBlur:()=>setHighlight('')
    });
    const pins=pieces.flatMap((piece,n)=>piece.pins.filter(pin=>pin.photo===index).map(pin=>({piece,n,pin})));
    return <div id={regionId}>
        <Gallery {...post} onPhoto={setIndex}
            overlay={numbers && pins.length>0 && <Pins items={pins} render={(piece,n,left,top)=>
                <button type="button" {...control(piece,'pin')} aria-label={(n+1)+'. '+piece.label}
                    className={s.pin+' '+(piece.ref===highlight?s.active:'')}
                    style={{left,top}}><NumberMark n={n}/></button>}/>}
            left={pins.length>0 && <button type="button" className={s.tool} aria-label={numbers?'Hide numbers':'Show numbers'}
                aria-pressed={numbers} onClick={()=>setNumbers(!numbers)}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1 12Q12 -4 23 12Q12 28 1 12Z"/><circle cx="12" cy="12" r="4"/>{!numbers&&<path d="M2 2L22 22"/>}</svg>
            </button>}
            right={owner && <button type="button" className={s.tool} aria-label="Edit credits" onClick={()=>setEditing(true)}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-5L17 3l4 4L9 19ZM14 6l4 4"/></svg>
            </button>}/>
        {interruption && active===undefined && <Recovery state={interruption} retry={retry}/>}
        {hasCredits(data) && <section className={s.credits} aria-label="Outfit credits">
            <div className={s.creditHeader}>
                <h1><button className={s.sectionTitle} type="button" {...trigger('all',null)}>
                    <svg aria-hidden="true" viewBox="0 0 22 22" className={s.starMark}><path fill="currentColor" d="M11 0l2.7 7.6 8.3.2-6.5 5 2.3 8-6.8-4.6L4.2 21l2.3-8L0 7.8l8.3-.2Z"/></svg><span>What I wore</span><svg aria-hidden="true" viewBox="0 0 12 16" className={s.readMark}><path d="m3 3 5 5-5 5" stroke="currentColor" fill="none" strokeWidth="2.4"/></svg>
                </button></h1>
                {coord && <div className={s.jump}><button className={s.fullcoord} type="button" {...trigger('coord',null)}><Title name={coord.title}/></button></div>}
            </div>
            {pieces.length>0 && <ol className={s.list}>{pieces.slice(0,9).map((p,n)=><li key={p.ref}>
                <button type="button" {...control(p,'list')} className={s.piece+' '+(p.ref===highlight?s.active:'')}>
                    <NumberMark n={n}/><span className={s.label}>{p.label}</span>
                </button>
            </li>)}</ol>}
            {pieces.length>9 && <button type="button" className={s.allPieces} {...trigger('more',null)}>
                See all {pieces.length} pieces
            </button>}
        </section>}
        {active!==undefined && <LookDialog post={post} data={data} active={active} setActive={setActive}
            openerId={openerId} regionId={regionId} interruption={interruption} retry={retry}
            close={()=>setActive(undefined)}/>}
        {owner && editing && <Editor images={post.images} id={post.id} onClose={()=>setEditing(false)}
            onSave={()=>{setEditing(false);setActive(undefined);setReload(n=>n+1);}}/>}
    </div>;
}
