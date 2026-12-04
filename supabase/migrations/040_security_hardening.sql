-- NextPass update 040: security and speed check-up before launch
-- Paste into Supabase -> SQL Editor -> New query -> Run. Safe to run more than once.
--
-- 1. Database functions can't be called by people who aren't signed in, except the three the
--    signed-out site needs: the public Recruitment Profile link, team invite links, and the
--    club search on the family sign-up form.
-- 2. Trigger functions can't be called directly by anyone (the triggers still run).
-- 3. Functions created later aren't callable by signed-out visitors unless a migration says so.
-- 4. Two helper functions get a fixed search_path.
-- 5. Privacy rules look up the signed-in user once per query instead of once per row.
-- 6. Indexes for every foreign key that didn't have one.
-- 7. Internal helpers (used only inside other database functions) can't be called from the app,
--    so nobody can, for example, look up a player's name and age by id.

-- 1 and 2
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig, p.prorettype = 'trigger'::regtype as is_trigger
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosecdef
  loop
    execute format('revoke execute on function %s from public, anon', f.sig);
    if f.is_trigger then
      execute format('revoke execute on function %s from authenticated', f.sig);
    else
      execute format('grant execute on function %s to authenticated', f.sig);
    end if;
  end loop;
end $$;
grant execute on function public.get_public_profile(text) to anon;
grant execute on function public.team_invite_info(uuid) to anon;
grant execute on function public.find_clubs(text) to anon;

-- 3
alter default privileges for role postgres in schema public revoke execute on functions from public, anon;

-- 4
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('age_on', 'team_media_team')
  loop
    execute format('alter function %s set search_path = public', f.sig);
  end loop;
end $$;

-- 5
do $$
declare pol record; q text; c text; stmt text;
begin
  for pol in
    select schemaname, tablename, policyname, qual, with_check from pg_policies
    where schemaname = 'public'
      and (coalesce(qual, '') ~ '(?<!SELECT )auth\.(uid|jwt|role)\(\)' or coalesce(with_check, '') ~ '(?<!SELECT )auth\.(uid|jwt|role)\(\)')
  loop
    q := regexp_replace(pol.qual, '(?<!SELECT )auth\.(uid|jwt|role)\(\)', '(select auth.\1())', 'g');
    c := regexp_replace(pol.with_check, '(?<!SELECT )auth\.(uid|jwt|role)\(\)', '(select auth.\1())', 'g');
    stmt := format('alter policy %I on %I.%I', pol.policyname, pol.schemaname, pol.tablename);
    if q is not null then stmt := stmt || format(' using (%s)', q); end if;
    if c is not null then stmt := stmt || format(' with check (%s)', c); end if;
    execute stmt;
  end loop;
end $$;

-- 6
do $$
declare fk record;
begin
  for fk in
    select c.conrelid::regclass as tbl, cl.relname as tname, a.attname as col
    from pg_constraint c
    join pg_class cl on cl.oid = c.conrelid
    join pg_namespace n on n.oid = cl.relnamespace
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    where c.contype = 'f' and n.nspname = 'public' and array_length(c.conkey, 1) = 1
      and not exists (select 1 from pg_index i where i.indrelid = c.conrelid and i.indkey[0] = c.conkey[1])
  loop
    execute format('create index if not exists %I on %s (%I)', fk.tname || '_' || fk.col || '_fk_idx', fk.tbl, fk.col);
  end loop;
end $$;

-- 7
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('add_player','update_player','club_approved','club_paid','is_college','is_discoverable','is_pro','listed_name','listing_card','player_age','player_has_access','rls_auto_enable')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.sig);
  end loop;
end $$;

-- Done. You should see "Success. No rows returned".
