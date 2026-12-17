"use client";
import './avatar.css';
import {useAuth} from '@/app/contexts/AuthContext';
import {ActiveAvatar} from './ActiveAvatar';
import {AvatarDisplay,usePublicAvatar} from './Viewer';

export function ProfileAvatar({username,isOwner}:{username:string;isOwner:boolean}){
  const {user}=useAuth();
  const member=isOwner&&user?.username===username&&!user.is_placeholder_username?user.id:null;
  const {view}=usePublicAvatar(member?null:'/api/avatars/profile/'+encodeURIComponent(username));
  if(member){
    return <div className="avatar-panel"><details open className="profile-avatar">
      <summary>My avatar <span>Owner preview</span></summary>
      <ActiveAvatar member={member} key={member}/>
      <form method="post" action="/auth/dressing-room"><button>Open Dressing Room in Coordex</button></form>
    </details></div>;
  }
  if(!view) return null;
  return <div className="avatar-panel"><details className="profile-avatar">
    <summary>View avatar <span>{view.audience==='outfit'?'Full body':'Portrait'}</span></summary>
    <AvatarDisplay view={view} key={view.audience}/>
  </details></div>;
}
