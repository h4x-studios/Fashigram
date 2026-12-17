-- Isolated P0 migration. Apply after the shared Dressing Room / Fashigram baseline.
-- The API uses the public key plus a validated scoped session, even for members.
begin;

grant update (status, joined_at) on public.fg_circle_members to anon;
create policy accept_own_invite on public.fg_circle_members
  for update to anon
  using (user_id = (select shared.fashigram_id()) and role = 'MEMBER'
         and status = 'INVITED' and joined_at is null)
  with check (user_id = (select shared.fashigram_id()) and role = 'MEMBER'
              and status = 'ACTIVE' and joined_at is not null);

-- Scope the random retry key to the author. Post IDs are still assigned by Postgres.
alter table public.fg_posts add column publish_key uuid;
create unique index fg_posts_publication on public.fg_posts (user_id, publish_key)
  where publish_key is not null;
grant insert (publish_key) on public.fg_posts to anon;

-- SECURITY INVOKER retains all existing post, image path, vote and session checks.
create function public.fg_publish_post(
  p_key uuid, p_style text, p_caption text, p_country text, p_images jsonb
) returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  member_id uuid := public.fg_id();
  published_id uuid;
begin
  if member_id is null then
    raise insufficient_privilege using message = 'Sign in to publish';
  end if;
  if p_key is null or p_images is null or jsonb_typeof(p_images) <> 'array'
      or jsonb_array_length(p_images) not between 1 and 3 then
    raise invalid_parameter_value using message = 'Expected one to three images';
  end if;

  insert into public.fg_posts (user_id, publish_key, declared_genre, caption, country_name)
    values (member_id, p_key, p_style, p_caption, p_country)
    on conflict (user_id, publish_key) where publish_key is not null do nothing
    returning id into published_id;

  if published_id is null then
    -- A previous request may have committed even if its response was lost.
    -- A retry should never restore a vote the author subsequently undid.
    select p.id into published_id from public.fg_posts p
      where p.user_id = member_id and p.publish_key = p_key
        and p.declared_genre = p_style and p.caption is not distinct from p_caption
        and p.country_name is not distinct from p_country
        and p_images = (
          select jsonb_agg(jsonb_build_object('url', i.url, 'path', i.storage_path) order by i.order_index)
          from public.fg_post_images i where i.post_id = p.id
        );
    if published_id is null then
      raise unique_violation using message = 'Submission changed during retry';
    end if;
    return published_id;
  end if;

  insert into public.fg_post_images(post_id, url, storage_path, order_index)
    select published_id, img->>'url', img->>'path', seq - 1
    from jsonb_array_elements(p_images) with ordinality as photos(img, seq);
  insert into public.fg_post_genre_votes(post_id, user_id, genre, vote_type)
    values (published_id, member_id, p_style, 'DECLARED');
  return published_id;
end;
$$;

revoke execute on function public.fg_publish_post(uuid,text,text,text,jsonb) from public, anon, authenticated;
grant execute on function public.fg_publish_post(uuid,text,text,text,jsonb) to anon;
notify pgrst, 'reload schema';
commit;
