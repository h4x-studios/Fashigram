-- P1 additions to the isolated Fashigram P0 baseline.
begin;
alter table public.fg_posts add column substyle text;
-- Snapshot of STYLE_SUBSTYLE_MAP. Extend this constraint when adding substyles.
alter table public.fg_posts add constraint fg_post_substyle check (
  substyle is null or coalesce((
    $styles${"Lolita":["Sweet Lolita","Gothic Lolita","Classic Lolita","Old-School Lolita","Country Lolita","Punk Lolita","Sailor Lolita","Hime Lolita","Shiro Lolita","Kuro Lolita","Guro Lolita","Ero Lolita","Wa Lolita","Qi Lolita","Military Lolita","Pirate Lolita","Steampunk Lolita","Nun Lolita","Casual Lolita","Mori / Natural Lolita","Hijab Lolita"],
    "Goth":["Traditional Goth","Romantic Goth","Victorian Goth","Cybergoth","Deathrock","Pastel Goth","Mall Goth","Nu-Goth","Corporate Goth","Fetish Goth","White Goth"],
    "Gyaru":["Kogal","Ganguro","Manba","Yamanba","Tsuyome Gyaru","Onee Gyaru","Ane Gyaru","Hime Gyaru","Himekaji","Agejo","Amekaji","Rokku","Ora Ora Kei","Mode Gyaru","Neo Gyaru","B-Gyaru"],
    "Punk":["Hardcore Punk","Street Punk","Anarcho-Punk","Crust Punk","Pop Punk","Cyberpunk","Steampunk","Punk Lolita"],
    "Emo":["Midwestern Emo","Scene","Mall Emo","Screamo","Emocore"],
    "Visual Kei":["Kote Kei","Koteosa Kei","Oshare Kei","Eroguro Kei","Angura Kei","Nagoya Kei"],
    "Decora":["Fairy Kei","Pop Kei","Cult Party Kei","Cyber Decora"],
    "Kawaii":["Fairy Kei","Yume Kawaii","Menhera","Gurokawa"],
    "Jirai Kei":["Classic Jirai","Subcul Jirai","Yami Jirai","Menhera Jirai","Goth Jirai","Tenshi Jirai","Ryousan Jirai","Casual Jirai","Idol Jirai","Cyber Jirai","Pien Jirai","Dark Girly Jirai"],
    "Girly Kei":["Classic Girly Kei","Dark Girly","Sweet Girly","French Girly","Retro Girly","Elegant Girly","Casual Girly","Romantic Girly","Vintage Girly","Gothic Girly","Ryousan Girly"],
    "Grunge":["Soft Grunge","Kinderwhore"],
    "Streetwear":["Luxury Streetwear","Skater","Hypebeast"],
    "Y2K":["McBling"],
    "Academia":["Dark Academia","Light Academia"],
    "Kei":["Mori Kei","Dolly Kei","Cult Party Kei","Angura Kei"]}$styles$::jsonb -> declared_genre
  ) ? substyle, false)
);
alter table public.fg_post_images add column description text check (length(description) <= 240);
grant insert(substyle) on public.fg_posts to anon;
grant insert(description) on public.fg_post_images to anon;

-- Retain the five-argument signature for older clients.
create function public.fg_publish_post(
  p_key uuid, p_style text, p_caption text, p_country text, p_images jsonb, p_substyle text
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

  insert into public.fg_posts (user_id, publish_key, declared_genre, caption, country_name, substyle)
    values (member_id, p_key, p_style, p_caption, p_country, p_substyle)
    on conflict (user_id, publish_key) where publish_key is not null do nothing
    returning id into published_id;

  if published_id is null then
    -- A previous request may have committed even if its response was lost.
    -- A retry should never restore a vote the author subsequently undid.
    select p.id into published_id from public.fg_posts p
      where p.user_id = member_id and p.publish_key = p_key
        and p.declared_genre = p_style and p.caption is not distinct from p_caption
        and p.country_name is not distinct from p_country
        and p.substyle is not distinct from p_substyle
        and p_images = (
          select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('url', i.url, 'path', i.storage_path, 'description', i.description)) order by i.order_index)
          from public.fg_post_images i where i.post_id = p.id
        );
    if published_id is null then
      raise unique_violation using message = 'Submission changed during retry';
    end if;
    return published_id;
  end if;

  insert into public.fg_post_images(post_id, url, storage_path, order_index, description)
    select published_id, img->>'url', img->>'path', seq - 1, img->>'description'
    from jsonb_array_elements(p_images) with ordinality as photos(img, seq);
  insert into public.fg_post_genre_votes(post_id, user_id, genre, vote_type)
    values (published_id, member_id, p_style, 'DECLARED');
  return published_id;
end;
$$;

revoke execute on function public.fg_publish_post(uuid,text,text,text,jsonb,text) from public, anon, authenticated;
grant execute on function public.fg_publish_post(uuid,text,text,text,jsonb,text) to anon;
notify pgrst, 'reload schema';
commit;
