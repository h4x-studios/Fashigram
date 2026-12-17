-- Requires the shared Coordex baseline and Fashigram P0 + P1.
begin;
create schema fg_snap;
revoke all on schema fg_snap from public, anon, authenticated;
grant usage on schema fg_snap to anon;
alter default privileges in schema fg_snap revoke execute on functions from public;

create table fg_snap.sets (
  post_id uuid primary key references public.fg_posts on delete cascade,
  revision int not null default 0,
  share_id uuid references public.coord_shares on delete set null,
  version text, coord_ref uuid unique,
  approved_at timestamptz not null default now()
);
create index on fg_snap.sets(share_id);
create table fg_snap.pieces (
  ref uuid primary key default gen_random_uuid(),
  post_id uuid not null references fg_snap.sets on delete cascade,
  item_id uuid not null references public.wardrobe_items on delete cascade,
  version text not null, position int not null,
  label text not null check(length(label) between 1 and 56 and label !~ '[[:cntrl:]]'),
  unique(post_id,position), unique(post_id,item_id), unique(post_id,ref)
);
create index on fg_snap.pieces(item_id);
create unique index fg_snap_photo_post on public.fg_post_images(post_id,id);
create table fg_snap.pins (
  post_id uuid not null, ref uuid not null, photo uuid not null,
  x numeric not null check(x between 0 and 1), y numeric not null check(y between 0 and 1),
  dx numeric not null check(dx between 0 and 1), dy numeric not null check(dy between 0 and 1),
  primary key(ref,photo),
  foreign key(post_id,ref) references fg_snap.pieces(post_id,ref) on delete cascade,
  foreign key(post_id,photo) references public.fg_post_images(post_id,id) on delete cascade
);
create index on fg_snap.pins(post_id,photo);
create table fg_snap.receipts (
  post_id uuid references public.fg_posts on delete cascade,
  key uuid, digest bytea not null, revision int not null, primary key(post_id,key)
);
alter table fg_snap.sets enable row level security;
alter table fg_snap.pieces enable row level security;
alter table fg_snap.pins enable row level security;
alter table fg_snap.receipts enable row level security;

-- These views and records are internal. No role used by either client can select them.
create view fg_snap.owners with (security_invoker=true) as
 select f.profile_ref as author,c.user_id from shared.app_memberships f
 join shared.app_memberships c using(user_id)
 join public.profiles p on p.id=c.profile_ref and p.user_id=c.user_id
 where f.app='fashigram' and c.app='coordex' and f.revoked_at is null
   and c.revoked_at is null and p.is_public_closet_enabled;
create view fg_snap.items with (security_invoker=true) as
 select w.user_id,w.id,w.name,w.category,im.id as image_id,
   encode(sha256(convert_to(jsonb_build_array(w.id,w.user_id,w.name,w.category,w.updated_at,
     im.id,im.storage_path)::text,'UTF8')),'hex') as handle
 from public.wardrobe_items w left join public.item_images im
   on im.id=w.primary_image_id and im.wardrobe_item_id=w.id and im.user_id=w.user_id
 where w.visibility='public' and w.lifecycle_status='active' and w.deleted_at is null;
-- A coordinate is indivisible. Check even uncredited pieces, ownership of any
-- chosen media and the precise saved layout, including its ordering.
create view fg_snap.coords with (security_invoker=true) as
 select c.id,c.user_id,c.title,c.share_token,a.members,
   encode(sha256(convert_to(jsonb_build_array(c.id,c.layout_snapshot_id,c.share_token,
     c.updated_at,c.published_at,c.title,a.layout)::text,'UTF8')),'hex') as handle
 from public.coord_shares c
 join public.outfit_layout_snapshots s on s.id=c.layout_snapshot_id and s.user_id=c.user_id
   and s.outfit_draft_id=c.outfit_draft_id
 cross join lateral (
   select array_agg(i.handle order by si.sort_order,si.id) as members,
     jsonb_agg(jsonb_build_array(si,i.handle,im.storage_path) order by si.id) as layout,
     bool_and(i.id is not null and (si.item_image_id is null or im.id is not null)) as safe
   from public.outfit_layout_snapshot_items si
   left join fg_snap.items i on i.id=si.wardrobe_item_id and i.user_id=c.user_id
   left join public.item_images im on im.id=si.item_image_id and im.user_id=c.user_id
     and im.wardrobe_item_id=si.wardrobe_item_id and im.storage_path is not null
   where si.snapshot_id=s.id
 ) a
 where c.visibility='public' and c.status='active' and c.unpublished_at is null
   and c.share_token ~ '^[A-Za-z0-9_-]{32,128}$' and length(trim(c.title))>0 and a.safe;

-- Retire approvals at the source even if a record is immediately made public again.
create function fg_snap.withdraw() returns trigger language plpgsql security definer set search_path='' set timezone='UTC' as $$
declare affected uuid[];
begin
 if tg_op='UPDATE' then
   if tg_table_name='profiles' then
     if old.is_public_closet_enabled is not distinct from new.is_public_closet_enabled then return new; end if;
   elsif tg_table_name='app_memberships' then
     if old.revoked_at is not distinct from new.revoked_at and old.profile_ref is not distinct from new.profile_ref then return new; end if;
   elsif old is not distinct from new then return new;
   end if;
 end if;
 if tg_table_name='wardrobe_items' then
   update fg_snap.sets set revision=revision+1 where post_id in (select post_id from fg_snap.pieces where item_id=old.id);
   delete from fg_snap.pieces where item_id=old.id;
   update fg_snap.sets set share_id=null,coord_ref=null,version=null,revision=revision+1
   where share_id in (select c.id from public.coord_shares c
     join public.outfit_layout_snapshot_items i on i.snapshot_id=c.layout_snapshot_id
     where i.wardrobe_item_id=old.id);
 elsif tg_table_name='coord_shares' then
   update fg_snap.sets set share_id=null,coord_ref=null,version=null,revision=revision+1 where share_id=old.id;
 else
   select array_agg(p.id) into affected from public.fg_posts p
     join shared.app_memberships f on f.profile_ref=p.user_id and f.app='fashigram'
     where f.user_id=old.user_id;
   delete from fg_snap.pieces where post_id=any(affected);
   update fg_snap.sets set share_id=null,coord_ref=null,version=null,revision=revision+1 where post_id=any(affected);
 end if;
 if tg_op='DELETE' then return old; end if;
 return new;
end $$;
create trigger fg_snap_withdraw before update of visibility,lifecycle_status,deleted_at,user_id on public.wardrobe_items
 for each row when (old.visibility is distinct from new.visibility or old.deleted_at is distinct from new.deleted_at
 or old.user_id is distinct from new.user_id or old.lifecycle_status is distinct from new.lifecycle_status)
 execute function fg_snap.withdraw();
create trigger fg_snap_delete before delete on public.wardrobe_items for each row execute function fg_snap.withdraw();
create trigger fg_snap_unlink before update on public.coord_shares for each row execute function fg_snap.withdraw();
create trigger fg_snap_disable before update of is_public_closet_enabled or delete on public.profiles
 for each row execute function fg_snap.withdraw();
create trigger fg_snap_revoke before update of revoked_at,profile_ref or delete on shared.app_memberships
 for each row execute function fg_snap.withdraw();

create view fg_snap.linked with (security_invoker=true) as
 select s.*,o.user_id,c.title,c.members,c.share_token
 from fg_snap.sets s join public.fg_posts p on p.id=s.post_id
 join fg_snap.owners o on o.author=p.user_id
 left join fg_snap.coords c on c.id=s.share_id and c.user_id=o.user_id and c.handle=s.version;
create view fg_snap.visible with (security_invoker=true) as
 select b.*,i.name,i.category,i.image_id,l.title,l.coord_ref,l.share_token,b.version=any(l.members) as included
 from fg_snap.pieces b join fg_snap.linked l using(post_id)
 join fg_snap.items i on i.id=b.item_id and i.user_id=l.user_id and i.handle=b.version;

create function fg_snap.read_set(p_post uuid,editing boolean) returns jsonb
 language plpgsql stable security definer set search_path='' set timezone='UTC' as $$
declare result jsonb;
begin
 if editing and not exists(select from public.fg_posts where id=p_post and user_id=public.fg_id()) then
   raise insufficient_privilege;
 end if;
 select jsonb_build_object(
   'coord',(select jsonb_build_object('title',l.title,'ref',case when editing then l.version else l.coord_ref::text end)
     from fg_snap.linked l where l.post_id=p_post and l.title is not null),
   'pieces',coalesce((select jsonb_agg(jsonb_build_object(
     'ref',case when editing then v.version else v.ref::text end,'label',v.label,
     'name',v.name,'category',v.category,'image',v.image_id is not null,'inCoord',coalesce(v.included,false),
     'pins',coalesce((select jsonb_agg(jsonb_build_object('photo',i.order_index,
       'x',n.x,'y',n.y,'dx',n.dx,'dy',n.dy) order by i.order_index)
       from fg_snap.pins n join public.fg_post_images i on i.id=n.photo where n.ref=v.ref),'[]'))
     order by v.position) from fg_snap.visible v where v.post_id=p_post),'[]')
 ) into result;
 if editing then
   result:=result||jsonb_build_object('revision',coalesce((select revision from fg_snap.sets where post_id=p_post),0));
 end if;
 return result;
end $$;

create function fg_snap.picker(q text,skip int) returns jsonb language plpgsql stable security definer set search_path='' set timezone='UTC' as $$
declare account uuid;
begin
 select user_id into account from fg_snap.owners where author=public.fg_id();
 if account is null then raise insufficient_privilege; end if;
 if q is null or length(q)>80 or skip is null or skip not between 0 and 100000 then raise invalid_parameter_value; end if;
 return (select coalesce(jsonb_agg(row),'[]') from (
   select * from (
     select 'item' as kind,handle as ref,name,category,image_id is not null as image,null::text[] as members
       from fg_snap.items where user_id=account and strpos(lower(name),lower(q))>0
     union all
     select 'coord',handle,title,null,false,members from fg_snap.coords
       where user_id=account and strpos(lower(title),lower(q))>0
   ) catalog order by kind,name,ref limit 31 offset skip
 ) row);
end $$;

create function fg_snap.resolve(kind text,handle text) returns jsonb language plpgsql stable security definer set search_path='' set timezone='UTC' as $$
begin
 if kind='photos' then
   return (select jsonb_agg(distinct jsonb_build_object('slot',si.id,'item',v.item_id,'image',v.image_id))
     from fg_snap.visible v join public.coord_shares c on c.share_token=v.share_token
     join public.outfit_layout_snapshot_items si on si.snapshot_id=c.layout_snapshot_id and si.wardrobe_item_id=v.item_id
     where v.share_token=$2 and v.included and v.image_id is not null and si.item_image_id is null);
 elsif kind='coord' then
   return (select jsonb_build_object('token',l.share_token) from fg_snap.linked l
     where l.coord_ref=handle::uuid and l.title is not null);
 elsif kind='piece' then
   return (select jsonb_build_object('id',v.item_id,'image',v.image_id,
     'coord',case when v.included then v.coord_ref end,'title',case when v.included then v.title end,
     'token',case when v.included then v.share_token end) from fg_snap.visible v where v.ref=handle::uuid);
 elsif kind='choice' then
   return (select jsonb_build_object('id',i.id,'image',i.image_id) from fg_snap.items i
     join fg_snap.owners o using(user_id) where o.author=public.fg_id() and i.handle=$2);
 end if;
 return null;
end $$;

create function fg_snap.save_set(p_post uuid,expected int,p_key uuid,credits jsonb)
 returns int language plpgsql security definer set search_path='' set timezone='UTC' as $$
declare
 writer_ref uuid:=public.fg_id(); account uuid; rev int; previous fg_snap.receipts;
 fingerprint bytea:=sha256(convert_to(jsonb_build_array(expected,credits)::text,'UTF8'));
 part jsonb; marker jsonb; piece uuid; photo_id uuid; item uuid; share uuid; n int:=0;
begin
 if writer_ref is null or not exists(select from public.fg_posts where id=p_post and user_id=writer_ref) then
   raise insufficient_privilege;
 end if;
 if p_key is null or expected is null or credits is null or jsonb_typeof(credits->'pieces') is distinct from 'array'
    or pg_column_size(credits)>65536 or jsonb_array_length(credits->'pieces')>60 then raise invalid_parameter_value; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_post::text,24));
 select * into previous from fg_snap.receipts where post_id=p_post and key=p_key;
 if found then
   if previous.digest<>fingerprint then raise unique_violation; end if;
   return previous.revision;
 end if;
 select user_id into account from fg_snap.owners where fg_snap.owners.author=writer_ref;
 if account is null then raise insufficient_privilege; end if;
 -- Lock the selected sources before validating. Readers independently recheck eligibility.
 perform 1 from public.wardrobe_items w join fg_snap.items i on i.id=w.id
 where w.user_id=account and i.handle in (select value->>'ref' from jsonb_array_elements(credits->'pieces'))
 order by w.id for share of w;
 if nullif(credits->'coord','null') is not null then
   select c.id into share from fg_snap.coords c join public.coord_shares s on s.id=c.id
   where c.user_id=account and c.handle=credits->'coord'->>'ref' for share of s;
   if share is null then raise unique_violation using message='Coordinate unavailable'; end if;
 end if;
 insert into fg_snap.sets(post_id) values (p_post) on conflict do nothing;
 update fg_snap.sets set revision=revision+1,approved_at=now(),share_id=share,
   version=credits->'coord'->>'ref',coord_ref=case when share is not null then gen_random_uuid() end
 where post_id=p_post and revision=expected returning revision into rev;
 if not found then raise unique_violation using message='Review changed credits'; end if;
 delete from fg_snap.pieces where post_id=p_post;
 for part in select value from jsonb_array_elements(credits->'pieces') loop
   select i.id into item from fg_snap.items i where i.user_id=account and i.handle=part->>'ref';
   if item is null then raise unique_violation using message='Piece unavailable'; end if;
   if jsonb_typeof(part->'pins') is distinct from 'array' or jsonb_array_length(part->'pins')>3
     or jsonb_typeof(part->'label') is distinct from 'string' then raise invalid_parameter_value; end if;
   insert into fg_snap.pieces(post_id,item_id,version,position,label)
     values(p_post,item,part->>'ref',n,btrim(part->>'label')) returning ref into piece;
   n:=n+1;
   for marker in select value from jsonb_array_elements(part->'pins') loop
     select id into photo_id from public.fg_post_images where post_id=p_post and order_index=(marker->>'photo')::int;
     if photo_id is null then raise invalid_parameter_value; end if;
     insert into fg_snap.pins values(p_post,piece,photo_id,(marker->>'x')::numeric,
       (marker->>'y')::numeric,(marker->>'dx')::numeric,(marker->>'dy')::numeric);
   end loop;
 end loop;
 insert into fg_snap.receipts values(p_post,p_key,fingerprint,rev);
 return rev;
end $$;

create function public.fg_credits(p_post uuid,p_edit boolean default false) returns jsonb
 language sql stable security invoker set search_path='' as $$ select fg_snap.read_set(p_post,coalesce(p_edit,false)) $$;
create function public.fg_picker(p_q text,p_skip int) returns jsonb
 language sql stable security invoker set search_path='' as $$ select fg_snap.picker(p_q,p_skip) $$;
create function public.fg_resolve(p_kind text,p_ref text) returns jsonb
 language sql stable security invoker set search_path='' as $$ select fg_snap.resolve(p_kind,p_ref) $$;
create function public.fg_save_credits(p_post uuid,p_revision int,p_key uuid,p_credits jsonb) returns int
 language sql security invoker set search_path='' as $$ select fg_snap.save_set(p_post,p_revision,p_key,p_credits) $$;

-- Preserve the P1 insert path, including its row policies and upload ownership checks.
create function public.fg_publish_look(p_key uuid,p_style text,p_caption text,p_country text,
 p_images jsonb,p_substyle text,p_credits jsonb) returns uuid
 language plpgsql security invoker set search_path='' as $$
declare id uuid;
begin
 id:=public.fg_publish_post(p_key,p_style,p_caption,p_country,p_images,p_substyle);
 perform public.fg_save_credits(id,0,p_key,p_credits);
 return id;
end $$;
revoke all on all tables in schema fg_snap from public,anon,authenticated;
revoke all on all functions in schema fg_snap from public,anon,authenticated;
revoke all on function public.fg_credits(uuid,boolean), public.fg_picker(text,int),
 public.fg_resolve(text,text),public.fg_save_credits(uuid,int,uuid,jsonb),
 public.fg_publish_look(uuid,text,text,text,jsonb,text,jsonb) from public,anon,authenticated;
grant execute on function fg_snap.read_set(uuid,boolean),fg_snap.picker(text,int),
 fg_snap.resolve(text,text),fg_snap.save_set(uuid,int,uuid,jsonb),
 public.fg_credits(uuid,boolean),public.fg_picker(text,int),public.fg_resolve(text,text),
 public.fg_save_credits(uuid,int,uuid,jsonb),public.fg_publish_look(uuid,text,text,text,jsonb,text,jsonb) to anon;
notify pgrst,'reload schema';
commit;
