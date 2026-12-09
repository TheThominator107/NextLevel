-- NextPass update 044: applying to tryouts and events, and messages between coaches and scouts
-- Paste into Supabase -> SQL Editor -> New query -> Run. Safe to run more than once.
-- 1. Families apply to an opportunity for one of their players. The host (the coach or scout who listed it,
--    or any coach at the club that listed it) accepts or declines. No payments: fees go to the host directly.
-- 2. Club coaches, college coaches and approved pro scouts can find each other and send private messages.

-- ---------- 1. applications ----------
create table if not exists public.opportunity_applications (
  id uuid primary key default gen_random_uuid(),
  opp_id uuid not null references public.opportunities(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  applied_by uuid not null references auth.users(id) on delete cascade,
  note text not null default '' check (char_length(note) <= 600),
  status text not null default 'pending' check (status in ('pending','accepted','declined','withdrawn')),
  host_note text not null default '' check (char_length(host_note) <= 600),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid,
  unique (opp_id, player_id)
);
alter table public.opportunity_applications enable row level security;

-- who runs an opportunity: whoever listed it, or the coaches of the club that listed it
create or replace function public.can_manage_opp(oid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from opportunities o where o.id = oid and (
    o.created_by = auth.uid() or (o.club_id is not null and o.club_id = my_club() and is_staff())))
$$;
revoke execute on function public.can_manage_opp(uuid) from anon;

drop policy if exists apps_read on public.opportunity_applications;
create policy apps_read on public.opportunity_applications for select
  using (is_my_player(player_id) or can_manage_opp(opp_id));
-- no direct writes: everything goes through the functions below

create or replace function public.apply_to_opp(p_opp uuid, p_player uuid, p_note text) returns uuid
language plpgsql security definer set search_path = public as $$
declare o opportunities; a opportunity_applications; aid uuid;
begin
  if auth.uid() is null or not is_my_player(p_player) then raise exception 'You can only apply for your own player.'; end if;
  select * into o from opportunities where id = p_opp;
  if not found then raise exception 'This event isn''t listed any more.'; end if;
  if coalesce(o.ends_on, o.starts_on) < current_date then raise exception 'This event has already happened.'; end if;
  select * into a from opportunity_applications where opp_id = p_opp and player_id = p_player;
  if found then
    if a.status in ('pending','accepted') then raise exception 'You already applied for this player.'; end if;
    if a.status = 'declined' then raise exception 'The host already declined this application.'; end if;
    update opportunity_applications set status = 'pending', note = left(trim(coalesce(p_note, '')), 600), applied_by = auth.uid(),
      created_at = now(), decided_at = null, decided_by = null, host_note = '' where id = a.id;
    return a.id;
  end if;
  insert into opportunity_applications (opp_id, player_id, applied_by, note)
    values (p_opp, p_player, auth.uid(), left(trim(coalesce(p_note, '')), 600)) returning id into aid;
  return aid;
end $$;

create or replace function public.withdraw_application(aid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare a opportunity_applications;
begin
  select * into a from opportunity_applications where id = aid;
  if not found or not is_my_player(a.player_id) then raise exception 'Application not found.'; end if;
  update opportunity_applications set status = 'withdrawn', decided_at = now(), decided_by = auth.uid() where id = aid;
end $$;

create or replace function public.decide_application(aid uuid, p_status text, p_note text) returns void
language plpgsql security definer set search_path = public as $$
declare a opportunity_applications;
begin
  select * into a from opportunity_applications where id = aid;
  if not found or not can_manage_opp(a.opp_id) then raise exception 'Application not found.'; end if;
  if p_status not in ('accepted','declined','pending') then raise exception 'Unknown status.'; end if;
  if a.status = 'withdrawn' then raise exception 'The family withdrew this application.'; end if;
  update opportunity_applications set status = p_status, host_note = left(trim(coalesce(p_note, '')), 600),
    decided_at = case when p_status = 'pending' then null else now() end, decided_by = auth.uid() where id = aid;
end $$;

-- the host's list: who applied, with what the family chose to share by applying
create or replace function public.opp_applicants(p_opp uuid) returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not can_manage_opp(p_opp) then raise exception 'Only the host can see the applications.'; end if;
  return coalesce((
    select json_agg(json_build_object(
      'id', a.id, 'status', a.status, 'note', a.note, 'host_note', a.host_note, 'created_at', a.created_at, 'decided_at', a.decided_at,
      'player_id', pl.id, 'player_name', pl.name, 'age', player_age(pl.id), 'birth_year', pl.birth_year,
      'positions', coalesce(to_json(pr.positions), '[]'::json), 'foot', coalesce(pr.foot, ''),
      'club_name', coalesce(c.name, ''),
      'parent_name', coalesce(m.name, ''), 'parent_email', coalesce(u.email, ''),
      'profile_slug', case when pr.visibility = 'public' and coalesce(pr.recruit->>'created', '') = 'true' and coalesce(player_age(pl.id), 0) >= 16 then pr.slug end)
      order by a.created_at)
    from opportunity_applications a
    join players pl on pl.id = a.player_id
    left join player_profiles pr on pr.player_id = pl.id
    left join clubs c on c.id = pl.club_id
    left join members m on m.id = a.applied_by
    left join auth.users u on u.id = a.applied_by
    where a.opp_id = p_opp and a.status <> 'withdrawn'), '[]'::json);
end $$;

revoke execute on function public.apply_to_opp(uuid, uuid, text) from anon;
revoke execute on function public.withdraw_application(uuid) from anon;
revoke execute on function public.decide_application(uuid, text, text) from anon;
revoke execute on function public.opp_applicants(uuid) from anon;

-- ---------- 2. messages between coaches and scouts ----------
create or replace function public.is_networker(uid uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from members m left join clubs c on c.id = m.club_id
                 where m.id = uid and m.role in ('admin','coach') and c.status = 'approved')
      or exists (select 1 from members m join college_coaches cc on cc.id = m.id where m.id = uid and m.role = 'college' and cc.status = 'approved')
      or exists (select 1 from members m join pro_scouts ps on ps.id = m.id where m.id = uid and m.role = 'pro' and ps.status = 'approved')
$$;
revoke execute on function public.is_networker(uuid) from anon;

create table if not exists public.network_messages (
  id uuid primary key default gen_random_uuid(),
  sender uuid not null references auth.users(id) on delete cascade,
  recipient uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  check (sender <> recipient)
);
create index if not exists network_messages_pair on public.network_messages (least(sender, recipient), greatest(sender, recipient), created_at);
alter table public.network_messages enable row level security;

drop policy if exists net_read on public.network_messages;
create policy net_read on public.network_messages for select using (sender = auth.uid() or recipient = auth.uid());
drop policy if exists net_send on public.network_messages;
create policy net_send on public.network_messages for insert
  with check (sender = auth.uid() and read_at is null and is_networker() and is_networker(recipient));

create or replace function public.network_mark_read(p_from uuid) returns void
language sql security definer set search_path = public as $$
  update network_messages set read_at = now() where recipient = auth.uid() and sender = p_from and read_at is null
$$;
revoke execute on function public.network_mark_read(uuid) from anon;

-- people you can message: name, title and organization only (no email)
create or replace function public.network_people(q text default '', ids uuid[] default null) returns json
language plpgsql stable security definer set search_path = public as $$
declare qq text := '%' || lower(trim(coalesce(q, ''))) || '%';
begin
  if not is_networker() then raise exception 'Only club coaches, college coaches and approved scouts can do this.'; end if;
  return coalesce((select json_agg(s.x order by s.name) from (
    select t.x, t.name from (
      select json_build_object('id', m.id, 'name', m.name, 'kind', 'club', 'title', case when m.role = 'admin' then 'Club admin' else 'Coach' end, 'org', c.name) x, m.id, m.name, c.name org
        from members m join clubs c on c.id = m.club_id
        where m.role in ('admin','coach') and c.status = 'approved'
      union all
      select json_build_object('id', m.id, 'name', cc.name, 'kind', 'college', 'title', cc.title, 'org', trim(cc.school || case when coalesce(cc.program, '') <> '' then ' · ' || cc.program else '' end)), m.id, cc.name, cc.school
        from members m join college_coaches cc on cc.id = m.id where m.role = 'college' and cc.status = 'approved'
      union all
      select json_build_object('id', m.id, 'name', ps.name, 'kind', 'pro', 'title', ps.title, 'org', ps.org), m.id, ps.name, ps.org
        from members m join pro_scouts ps on ps.id = m.id where m.role = 'pro' and ps.status = 'approved'
    ) t where t.id <> auth.uid()
        and (case when ids is not null then t.id = any(ids) else (qq = '%%' or lower(coalesce(t.name, '')) like qq or lower(coalesce(t.org, '')) like qq) end)
      order by t.name limit 60) s), '[]'::json);
end $$;
revoke execute on function public.network_people(text, uuid[]) from anon;

do $$ begin
  begin alter publication supabase_realtime add table public.opportunity_applications; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.network_messages; exception when duplicate_object then null; end;
end $$;

-- Done. You should see "Success. No rows returned".
