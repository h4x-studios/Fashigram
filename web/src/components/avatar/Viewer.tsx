"use client";
import './avatar.css';
import {useEffect,useState,useEffectEvent} from 'react';
import {doll,makeDefs,styles,hairColors} from './wardrobe-renderer.mjs';
import {normalizeTraits} from './traits.mjs';

export const viewerPath=false?'/x/avatar/':'/avatar/';
const brand=false?'Coordex':'Fashigram';
const options={hidden:'Hidden',portrait:'Portrait',outfit:'Full body'};
type Audience=keyof typeof options;
type Settings={ref:string;audience:Audience;closetEnabled:boolean|null;onProfile:boolean};
type PublicAvatar={
  revision:number;rig:string;hairColor:string;traits:Record<string,string>;
  items:string[];audience:'portrait'|'outfit';
};

function CopyLink({url}:{url:string}){
  const [message,setMessage]=useState('');
  async function copy(){
    try{
      await navigator.clipboard.writeText(url);
      setMessage('Link copied');
    }catch{
      setMessage('Select the link below');
    }
  }
  return <><button className="text copy" type="button" onClick={copy}>{message||'Copy link'}</button>
    {message.startsWith('Select')&&<input value={url} readOnly onFocus={e=>e.target.select()} aria-label="Viewer link"/>}
  </>;
}

export function Sharing({member}:{member:string}){
  const [saved,setSaved]=useState<Settings|null>(null);
  const [choice,setChoice]=useState<Audience>('hidden');
  const enabled = !!saved?.closetEnabled;
  const [listed,setListed]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState(false);
  async function settings(save=false,signal?:AbortSignal){
    setBusy(true);
    setError(false);
    try{
      const body=new URLSearchParams({visibility:choice});

      if(!false && listed!==saved?.onProfile) body.set('on_profile',String(listed));
      const r=await fetch('/api/avatars/sharing',{
        method:save?'POST':'GET',headers:{'X-App-Member':member},
        body:save?body:undefined,cache:'no-store',signal
      });
      if([401,409].includes(r.status)){location.replace('/');return;}
      if(!r.ok) throw Error();
      const next:Settings=await r.json();
      setSaved(next);
      setChoice(next.audience);

      setListed(next.onProfile);
    }catch{if(!signal?.aborted) setError(true);}
    finally{if(!signal?.aborted)setBusy(false);}
  }
  const loadSettings=useEffectEvent((signal:AbortSignal)=>settings(false,signal));
  useEffect(()=>{
    const controller=new AbortController();
    void loadSettings(controller.signal);
    return ()=>controller.abort();
  },[member]);
  const live=saved&&saved.audience!=='hidden'&&(!false||saved.closetEnabled);
  const url=viewerPath+saved?.ref;
  const changed=saved&&(choice!==saved.audience||listed!==saved.onProfile);
  return <details className="sharing">
    <summary>Avatar visibility <span>{saved?(live?options[saved.audience]+(saved.onProfile?' · On profile':' · Link only'):'Hidden'):'…'}</span></summary>
    {saved&&<>
      <p>When sharing is on, anyone with the link can see your active avatar and future changes.
        Saved looks stay private. Choose visibility separately in each app.</p>
      <fieldset disabled={busy}>
        <legend>Anyone with the link can see</legend>
        <div className="segments">
          {Object.entries(options).map(([key,label])=>
            <label key={key}><input type="radio" name="audience" value={key}
              checked={choice===key} onChange={()=>setChoice(key as Audience)}/><span>{label}</span></label>)}
        </div>

        {!false&&<label className="closet"><input type="checkbox" checked={listed}
          onChange={e=>setListed(e.target.checked)}/>Also show on my public Fashigram profile</label>}
        {!false&&listed&&choice==='hidden'&&<p>Your profile avatar stays hidden until you choose Portrait or Full body.</p>}
        {false&&!enabled&&choice!=='hidden'&&<p>The viewer stays hidden while your public closet is off. Enabling your closet in Settings will also show this avatar on it.</p>}
        {changed&&<button type="button" onClick={()=>settings(true)}>Save sharing</button>}
      </fieldset>
      {live&&!changed&&<div className="link-row"><a href={url}>View public avatar</a>
        <CopyLink url={location.origin+url}/></div>}
    </>}
    {error&&<p role="alert">Unable to update sharing. <button className="text" onClick={()=>settings()}>Reload settings</button></p>}
  </details>;
}

export function usePublicAvatar(url:string|null){
  const [view,setView]=useState<PublicAvatar|null>();
  const [retry,setRetry]=useState(false);
  useEffect(()=>{
    if(!url) return;
    const controller=new AbortController();
    let pending=false;
    async function refresh(){
      if(document.hidden||pending)return;
      pending=true;
      try{
        const response=await fetch(url!,{
          credentials:'omit',cache:'no-store',signal:controller.signal
        });
        if(controller.signal.aborted) return;
        if(response.status===404){
          setView(null);
          setRetry(false);
          return;
        }
        if(!response.ok) throw Error();
        const next:PublicAvatar|null=await response.json();
        if(controller.signal.aborted) return;
        if(!next){setView(null);setRetry(false);return;}
        if(!['portrait','outfit'].includes(next.audience)||next.rig!=='original-v1'||
          !hairColors.some(c=>c.id===next.hairColor)||!next.items.every(id=>styles.some(s=>s.id===id))) throw Error();
        setView(prev=>prev?.revision===next.revision&&prev.audience===next.audience?prev:next);
        setRetry(false);
      }catch{
        if(!controller.signal.aborted){setView(null);setRetry(true);}
      }finally{pending=false;}
    }
    void refresh();
    const timer=setInterval(refresh,4000);
    window.addEventListener('focus',refresh);
    window.addEventListener('pageshow',refresh);
    document.addEventListener('visibilitychange',refresh);
    return ()=>{
      clearInterval(timer);
      controller.abort();
      window.removeEventListener('focus',refresh);
      window.removeEventListener('pageshow',refresh);
      document.removeEventListener('visibilitychange',refresh);
    };
  },[url]);
  return {view,retry};
}

export function Viewer({reference}:{reference:string}){
  const {view,retry}=usePublicAvatar('/api/avatars/public/'+encodeURIComponent(reference));
  const header=<div className="avatar-heading"><a href={false?'/x/app/':'/'}>{brand}</a><span>Public avatar</span></div>;
  if(!view) return <>{header}<h1 role="status">{view===undefined?'Loading avatar…':retry?'Connection lost. Retrying…':'Avatar unavailable'}</h1>
    {view===null&&!retry&&<p>This link is private or unavailable.</p>}</>;
  return <>{header}<AvatarDisplay view={view} shareUrl={location.origin+location.pathname}/></>;
}

export function AvatarDisplay({view,shareUrl}:{view:PublicAvatar;shareUrl?:string}){
  const [portrait,setPortrait]=useState(false);
  const close=portrait||view.audience==='portrait';
  const traits=normalizeTraits(view.traits);
  const pieces=view.items.map(id=>styles.find(s=>s.id===id)!);
  const description=[hairColors.find(c=>c.id===view.hairColor)!.name+' hair',traits.style,
    traits.eyes+' eyes',traits.frames!=='none'?traits.frames+' glasses':'',
    ...pieces.map(p=>p.name)].filter(Boolean).join(', ');
  return <article className="lookbook" data-revision={view.revision} data-audience={view.audience}>
      <div className="runway" data-scene={traits.scene}>
        <div className={'figure'+(close?' close':'')} role="img" aria-label={description}
          dangerouslySetInnerHTML={{__html:makeDefs()+doll(view.items,close,view.hairColor,traits)}}/>
      </div>
      <div className="viewer-info">
        {shareUrl?<h1>{close?'Portrait':'The full look'}</h1>:<h2>{close?'Portrait':'The full look'}</h2>}
        {view.audience==='outfit'&&<>
          <div className="segments" role="group" aria-label="View">
            <button aria-pressed={!portrait} onClick={()=>setPortrait(false)}>Full body</button>
            <button aria-pressed={portrait} onClick={()=>setPortrait(true)}>Close-up</button>
          </div>
          <details className="pieces"><summary>Wearing · {pieces.length} {pieces.length===1?'piece':'pieces'}</summary>
            {pieces.length?pieces.map(p=><p key={p.id}>{p.name}</p>):<p>Base layer</p>}
          </details>
        </>}
        {shareUrl&&<CopyLink url={shareUrl}/>}
      </div>
    </article>;
}
