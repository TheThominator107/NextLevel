-- NextPass update 045: delete your account, report messages, block people (needed for the App Store and Google Play)
-- Paste into Supabase -> SQL Editor -> New query -> Run. Safe to run more than once.

-- ---------- 1. delete my account ----------
-- Removes the sign-in and everything that belongs only to this person. A family's players go too, unless
-- another parent on the account is still linked to them. Chat messages they wrote stay in the team's history
-- as "Former member". Coach reviews and references stay with the player. Stops first if a paid plan is still running or a club would be
-- left without an admin.
create or replace function public.delete_my_account() returns json
language plpgsql security definer set search_path = public, auth as $$
declare uid uuid := auth.uid(); me members; c clubs; n_players int := 0;
begin
  if uid is null then raise exception 'Sign in first.'; end if;
  select * into me from members where id = uid;

  if found then
    -- a plan that's still billing must be cancelled first, so no one is charged after the account is gone
    if me.family_billing_status in ('active','trialing','past_due') and not coalesce(me.family_cancel_at_period_end, false) then
      raise exception 'Cancel Full Access in Manage billing first, then delete your account.';
    end if;

    if me.role = 'admin' and me.club_id is not null then
      select * into c from clubs where id = me.club_id;
      if not exists (select 1 from members where club_id = me.club_id and role = 'admin' and id <> uid) then
        if exists (select 1 from members where club_id = me.club_id and id <> uid)
           or exists (select 1 from players where club_id = me.club_id) then
          raise exception 'You''re the only admin of %. Make another coach a club admin first (Club page), then delete your account.', c.name;
        end if;
        if c.billing_status in ('active','trialing','past_due') and not coalesce(c.cancel_at_period_end, false) then
          raise exception 'Cancel the club plan in Manage billing first, then delete your account.';
        end if;
        delete from clubs where id = c.id;   -- an empty club with no one else in it
      end if;
    end if;

    if me.role = 'family' then
      with mine as (
        select fl.player_id from family_links fl where fl.member_id = uid
          and not exists (select 1 from family_links o where o.player_id = fl.player_id and o.member_id <> uid))
      delete from players where id in (select player_id from mine);
      get diagnostics n_players = row_count;
    end if;
  end if;

  update messages set author_name = 'Former member' where author_id = uid;
  update private_messages set author_name = 'Former member' where author_id = uid;
  delete from auth.users where id = uid;   -- members, consents, shortlists, messages to/from scouts and the rest follow
  return json_build_object('ok', true, 'players_removed', n_players);
end $$;
revoke execute on function public.delete_my_account() from anon;

-- ---------- 2. reports ----------
create table if not exists public.content_reports (
  id uuid primary key default gen_random_uuid(),
  reporter uuid references auth.users(id) on delete set null,
  kind text not null check (kind in ('team','private','network','opportunity','profile','other')),
  item_id text not null default '',
  reported_user uuid references auth.users(id) on delete set null,
  reported_name text not null default '' check (char_length(reported_name) <= 120),
  reason text not null check (reason in ('bullying','inappropriate','spam','child_safety','other')),
  details text not null default '' check (char_length(details) <= 1000),
  excerpt text not null default '' check (char_length(excerpt) <= 600),
  club_id uuid references public.clubs(id) on delete set null,
  status text not null default 'open' check (status in ('open','handled')),
  created_at timestamptz not null default now(),
  handled_at timestamptz
);
alter table public.content_reports enable row level security;
drop policy if exists reports_insert on public.content_reports;
create policy reports_insert on public.content_reports for insert with check (reporter = auth.uid() and status = 'open');
drop policy if exists reports_read on public.content_reports;
create policy reports_read on public.content_reports for select using (reporter = auth.uid() or is_platform_admin());
drop policy if exists reports_update on public.content_reports;
create policy reports_update on public.content_reports for update using (is_platform_admin()) with check (is_platform_admin());

-- ---------- 3. blocks ----------
create table if not exists public.user_blocks (
  blocker uuid not null references auth.users(id) on delete cascade,
  blocked uuid not null references auth.users(id) on delete cascade,
  blocked_name text not null default '' check (char_length(blocked_name) <= 120),
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);
alter table public.user_blocks enable row level security;
drop policy if exists blocks_own on public.user_blocks;
create policy blocks_own on public.user_blocks for all using (blocker = auth.uid()) with check (blocker = auth.uid());

-- someone you blocked can't send you coach-to-coach messages
create or replace function public.is_blocked_by(target uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from user_blocks where blocker = target and blocked = auth.uid())
$$;
revoke execute on function public.is_blocked_by(uuid) from anon;
drop policy if exists net_send on public.network_messages;
create policy net_send on public.network_messages for insert
  with check (sender = auth.uid() and read_at is null and is_networker() and is_networker(recipient) and not is_blocked_by(recipient));

do $$ begin
  begin alter publication supabase_realtime add table public.content_reports; exception when duplicate_object then null; end;
end $$;

-- Done. You should see "Success. No rows returned".
