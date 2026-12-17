"use client";
import {useId, type ReactNode} from 'react';
import {useAppearance} from './ActiveAvatar';
import {usePublicAvatar} from './Viewer';
import {makeDefs,doll} from './wardrobe-renderer.mjs';
import './avatar.css';

type Props={member?:string;username?:string;className:string;children?:ReactNode};
export function Badge({member,username,className,children}:Props){
  const {worn}=useAppearance(member);
  const {view}=usePublicAvatar(!member && username ? '/api/avatars/profile/'+encodeURIComponent(username):null);
  const prefix=useId().replace(/[^a-zA-Z0-9]/g,'')+'-';
  const recipe=member?worn:view;
  if(!recipe?.revision) return children||null;
  const markup=(makeDefs()+doll(recipe.items,true,recipe.hairColor,recipe.traits))
    .replaceAll('id="','id="'+prefix).replaceAll('href="#','href="#'+prefix).replaceAll('url(#','url(#'+prefix);
  return <span className={'worn-badge '+className} role="img" aria-label="Avatar portrait"
    dangerouslySetInnerHTML={{__html:markup}}/>;
}
