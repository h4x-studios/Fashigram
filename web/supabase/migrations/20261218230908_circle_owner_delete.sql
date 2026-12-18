-- Memberships and Spotlight entries already cascade on circle deletion.
-- The original posts have no dependency on the circle.
begin;
grant delete on public.fg_circles to anon;
create policy delete_own_circle on public.fg_circles
    for delete to anon using (owner_user_id = (select shared.fashigram_id()));
commit;
