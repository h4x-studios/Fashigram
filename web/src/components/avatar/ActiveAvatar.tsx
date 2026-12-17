"use client";
import './avatar.css';
import {useEffect,useState} from 'react';
import {doll,styles,initial,makeDefs,hairColors} from './wardrobe-renderer.mjs';

import {Sharing} from './Viewer';

type Appearance = {revision:number;name:string;items:string[];hairColor:string;traits?:Record<string,string>};
const starter:Appearance={revision:0,name:'My avatar',items:initial,hairColor:'espresso'};

export function useAppearance(member?:string){
  const [worn,setWorn]=useState<Appearance|null>(null);
  const [error,setError]=useState(false);
  useEffect(()=>{
    let ended=false, loading=false;
    const controller=new AbortController();
    async function reload(){
      if(!member||ended||loading||document.hidden) return;
      loading=true;
      try{
        const res=await fetch('/api/avatars/active',{
          headers:{'X-App-Member':member},cache:'no-store',signal:controller.signal
        });
        if(ended) return;
        if([401,409].includes(res.status)){ setWorn(null); setError(true); return; }
        if(!res.ok) throw Error('Appearance unavailable');
        const next:Appearance=await res.json()||starter;
        if(!hairColors.some(h=>h.id===next.hairColor) ||
           !next.items.every(item=>styles.some(s=>s.id===item))) throw Error('Unknown artwork');
        if(!ended){
          setWorn(prev=>prev?.revision===next.revision && prev?.name===next.name?prev:next);
          setError(false);
        }
      }catch{
        if(!ended){ setError(true);setWorn(null); }
      }finally{loading=false;}
    }
    void reload();
    const timer=setInterval(reload,4000);
    window.addEventListener('focus',reload);
    window.addEventListener('pageshow',reload);
    document.addEventListener('visibilitychange',reload);
    return ()=>{
      ended=true;
      clearInterval(timer);
      controller.abort();
      window.removeEventListener('focus',reload);
      window.removeEventListener('pageshow',reload);
      document.removeEventListener('visibilitychange',reload);
    };
  },[member]);
  return {worn,error};
}

export function ActiveAvatar({member}:{member:string}){
  const {worn,error}=useAppearance(member);
  if(!worn) return <p role="status">{error?'Unable to refresh your avatar. Retrying…':'Loading your avatar…'}</p>;
  return <><section data-scene={worn.traits?.scene||"blush"} className="appearance" data-revision={worn.revision} aria-label="My avatar">
    <div className="profile-copy">
      <small>{worn.revision?'Active avatar':'Starter avatar'}</small>
      <h2>{worn.name}</h2>
      <p>{worn.revision?'Worn in both apps':'Choose your first outfit in the Dressing Room.'}</p>
    </div>
    <div className="profile-doll" role="img" aria-label="Active avatar"
      dangerouslySetInnerHTML={{__html:makeDefs()+doll(worn.items,false,worn.hairColor,worn.traits)}}/>
  </section>
    {worn.revision>0 && <Sharing member={member} key={member}/>}
  </>;
}
