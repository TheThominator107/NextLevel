-- 046: phone notifications for the NextPass apps (iPhone and Android).
-- push_tokens   one row per phone that turned notifications on (the app registers it; signing out removes it)
-- push_queue    one row per event worth a notification; it holds only a pointer (table + row id), never message text
-- push_payload  works out who gets the notification and what it says; only the send-push function can call it
-- Triggers add events to the queue and wake the send-push edge function through pg_net. The function only
-- ever sends what is waiting in the queue, so calling it from outside can't make it send anything new.

create extension if not exists pg_net;

create table if not exists public.push_tokens (
  token text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  platform text not null check (platform in ('ios','android')),
  lang text not null default 'en' check (lang in ('en','es')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists push_tokens_user on public.push_tokens(user_id);
alter table public.push_tokens enable row level security;
drop policy if exists push_tokens_read on public.push_tokens;
create policy push_tokens_read on public.push_tokens for select using (user_id = (select auth.uid()));
drop policy if exists push_tokens_delete on public.push_tokens;
create policy push_tokens_delete on public.push_tokens for delete using (user_id = (select auth.uid()));

-- a phone can move between accounts (sign out, sign in as someone else), so registering takes the token over
create or replace function public.register_push(p_token text, p_platform text, p_lang text default 'en')
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if p_platform not in ('ios','android') then raise exception 'Unknown phone type.'; end if;
  if char_length(coalesce(p_token, '')) not between 20 and 4096 then raise exception 'That phone token doesn''t look right.'; end if;
  insert into push_tokens (token, user_id, platform, lang)
  values (p_token, auth.uid(), p_platform, case when p_lang = 'es' then 'es' else 'en' end)
  on conflict (token) do update set user_id = excluded.user_id, platform = excluded.platform, lang = excluded.lang, updated_at = now();
  -- keep at most 10 phones per account
  delete from push_tokens where user_id = auth.uid() and token in (
    select token from push_tokens where user_id = auth.uid() order by updated_at desc offset 10);
end $$;

-- knowing the token is proof of holding the phone, so this works when signing out too
create or replace function public.unregister_push(p_token text)
returns void language sql security definer set search_path = public as $$
  delete from push_tokens where token = p_token;
$$;
revoke all on function public.register_push(text, text, text) from public, anon;
revoke all on function public.unregister_push(text) from public, anon;
grant execute on function public.register_push(text, text, text) to authenticated;
grant execute on function public.unregister_push(text) to authenticated;

create table if not exists public.push_queue (
  id bigint generated always as identity primary key,
  kind text not null,
  rid uuid not null,
  ev text not null default 'new',
  actor uuid,
  created_at timestamptz not null default now(),
  claimed_at timestamptz
);
create index if not exists push_queue_open on public.push_queue(id) where claimed_at is null;
alter table public.push_queue enable row level security;  -- no policies: only the service role reads it

-- add an event and wake the sender; a failure here must never stop the message itself from saving
create or replace function public.push_enqueue()
returns trigger language plpgsql security definer set search_path = public as $$
declare k text := tg_table_name; e text := 'new'; who uuid; j jsonb := to_jsonb(new);
begin
  if tg_op = 'UPDATE' then
    e := j->>'status';
    if e is not distinct from (to_jsonb(old)->>'status') then return new; end if;
    if k = 'opportunity_applications' and e not in ('accepted','declined') then return new; end if;
    if k = 'join_requests' and e not in ('approved','declined') then return new; end if;
    if k = 'meetings' and e not in ('scheduled','cancelled') then return new; end if;
  end if;
  -- fields are read from json because each table names its author differently
  who := (case k
    when 'messages' then j->>'author_id'
    when 'private_messages' then j->>'author_id'
    when 'network_messages' then j->>'sender'
    when 'meetings' then case when tg_op = 'INSERT' then j->>'created_by' else coalesce(j->>'updated_by', auth.uid()::text) end
    when 'opportunity_applications' then case when tg_op = 'INSERT' then j->>'applied_by' else j->>'decided_by' end
    when 'recruit_interest' then j->>'coach_id'
    when 'reviews' then j->>'coach_id'
    when 'join_requests' then case when tg_op = 'INSERT' then j->>'requested_by' else auth.uid()::text end
    else auth.uid()::text end)::uuid;
  begin
    insert into push_queue (kind, rid, ev, actor) values (k, (j->>'id')::uuid, e, who);
    perform net.http_post(
      url := 'https://acooqawdftsqbdrxgepc.supabase.co/functions/v1/send-push',
      body := '{}'::jsonb,
      headers := '{"Content-Type":"application/json"}'::jsonb,
      timeout_milliseconds := 5000);
  exception when others then
    raise warning 'push_enqueue: %', sqlerrm;
  end;
  return new;
end $$;
revoke all on function public.push_enqueue() from public, anon, authenticated;

drop trigger if exists push_messages on public.messages;
create trigger push_messages after insert on public.messages for each row execute function public.push_enqueue();
drop trigger if exists push_private_messages on public.private_messages;
create trigger push_private_messages after insert on public.private_messages for each row execute function public.push_enqueue();
drop trigger if exists push_network_messages on public.network_messages;
create trigger push_network_messages after insert on public.network_messages for each row execute function public.push_enqueue();
drop trigger if exists push_meetings on public.meetings;
create trigger push_meetings after insert or update of status on public.meetings for each row execute function public.push_enqueue();
drop trigger if exists push_applications on public.opportunity_applications;
create trigger push_applications after insert or update of status on public.opportunity_applications for each row execute function public.push_enqueue();
drop trigger if exists push_interest on public.recruit_interest;
create trigger push_interest after insert on public.recruit_interest for each row execute function public.push_enqueue();
drop trigger if exists push_reviews on public.reviews;
create trigger push_reviews after insert on public.reviews for each row execute function public.push_enqueue();
drop trigger if exists push_join_requests on public.join_requests;
create trigger push_join_requests after insert or update of status on public.join_requests for each row execute function public.push_enqueue();

-- the family accounts linked to a player
create or replace function public.push_family(pid uuid) returns setof uuid
language sql stable security definer set search_path = public as $$
  select member_id from family_links where player_id = pid
$$;
-- the coaches of a player's team; the club admins when the team has no coach
create or replace function public.push_staff_for(pid uuid) returns setof uuid
language sql stable security definer set search_path = public as $$
  with p as (select club_id, team_id from players where id = pid),
  coaches as (select tc.member_id from team_coaches tc join members m on m.id = tc.member_id, p
              where tc.team_id = p.team_id and m.club_id = p.club_id and m.role in ('admin','coach'))
  select member_id from coaches
  union
  select m.id from members m, p where m.club_id = p.club_id and m.role = 'admin' and not exists (select 1 from coaches)
$$;
create or replace function public.push_name(uid uuid) returns text
language sql stable security definer set search_path = public as $$
  select coalesce(nullif((select name from college_coaches where id = uid), ''), nullif((select name from pro_scouts where id = uid), ''),
                  nullif((select name from members where id = uid), ''), 'Someone')
$$;
create or replace function public.push_cut(t text, n int default 140) returns text
language sql immutable as $$
  select case when char_length(regexp_replace(coalesce(t, ''), '\s+', ' ', 'g')) > n
              then left(regexp_replace(coalesce(t, ''), '\s+', ' ', 'g'), n - 1) || '…'
              else regexp_replace(coalesce(t, ''), '\s+', ' ', 'g') end
$$;

-- who gets a queued event and what it says, in English and Spanish; null when nothing should be sent
create or replace function public.push_payload(qid bigint)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare q push_queue; users uuid[]; en_t text; en_b text; es_t text; es_b text; d jsonb := '{}'::jsonb;
  m messages; pm private_messages; nm network_messages; mt meetings; a opportunity_applications; o opportunities;
  ri recruit_interest; rv reviews; jr join_requests; pname text; tname text; who text;
begin
  select * into q from push_queue where id = qid;
  if not found then return null; end if;
  who := push_name(q.actor);

  if q.kind = 'messages' then
    select * into m from messages where id = q.rid; if not found then return null; end if;
    select name into tname from teams where id = m.team_id;
    select array_agg(distinct u) into users from (
      select tc.member_id u from team_coaches tc where tc.team_id = m.team_id
      union select f.member_id from players p join family_links f on f.player_id = p.id where p.team_id = m.team_id and p.club_id = m.club_id
      union select id from members where club_id = m.club_id and m.team_id is null) x;
    en_t := coalesce(tname, 'Team chat') || case when m.announce then ' · Announcement' else '' end;
    es_t := coalesce(tname, 'Chat del equipo') || case when m.announce then ' · Anuncio' else '' end;
    en_b := coalesce(nullif(m.author_name, ''), who) || ': ' || push_cut(m.text); es_b := en_b;
    d := jsonb_build_object('v', 'team', 'team', m.team_id);

  elsif q.kind = 'private_messages' then
    select * into pm from private_messages where id = q.rid; if not found then return null; end if;
    select name into pname from players where id = pm.player_id;
    if exists (select 1 from family_links where player_id = pm.player_id and member_id = pm.author_id)
      then select array_agg(u) into users from push_staff_for(pm.player_id) u;
      else select array_agg(u) into users from push_family(pm.player_id) u; end if;
    en_t := 'Message about ' || coalesce(pname, 'your player'); es_t := 'Mensaje sobre ' || coalesce(pname, 'tu jugador');
    en_b := coalesce(nullif(pm.author_name, ''), who) || ': ' || push_cut(pm.text); es_b := en_b;
    d := jsonb_build_object('v', 'pm', 'player', pm.player_id);

  elsif q.kind = 'network_messages' then
    select * into nm from network_messages where id = q.rid; if not found then return null; end if;
    users := array[nm.recipient];
    en_t := who; es_t := who; en_b := push_cut(nm.body); es_b := en_b;
    d := jsonb_build_object('v', 'net', 'who', nm.sender);

  elsif q.kind = 'meetings' then
    select * into mt from meetings where id = q.rid; if not found then return null; end if;
    select name into pname from players where id = mt.player_id;
    if exists (select 1 from family_links where player_id = mt.player_id and member_id = q.actor)
      then select array_agg(u) into users from push_staff_for(mt.player_id) u;
      else select array_agg(u) into users from push_family(mt.player_id) u; end if;
    if q.ev = 'new' then
      en_t := 'Meeting request'; es_t := 'Solicitud de reunión';
      en_b := who || ' asked to meet about ' || coalesce(pname, 'a player') || coalesce(': ' || nullif(push_cut(mt.topic, 80), ''), '');
      es_b := who || ' pidió una reunión sobre ' || coalesce(pname, 'un jugador') || coalesce(': ' || nullif(push_cut(mt.topic, 80), ''), '');
    else
      en_t := 'Meeting update'; es_t := 'Novedad de la reunión';
      en_b := 'The meeting about ' || coalesce(pname, 'your player') || case q.ev when 'scheduled' then ' is scheduled. Open NextPass to see the time' else ' was cancelled' end || '.';
      es_b := 'La reunión sobre ' || coalesce(pname, 'tu jugador') || case q.ev when 'scheduled' then ' está programada. Abre NextPass para ver la hora' else ' fue cancelada' end || '.';
    end if;
    d := jsonb_build_object('v', 'meeting', 'player', mt.player_id, 'meeting', mt.id);

  elsif q.kind = 'opportunity_applications' then
    select * into a from opportunity_applications where id = q.rid; if not found then return null; end if;
    select * into o from opportunities where id = a.opp_id;
    select name into pname from players where id = a.player_id;
    if q.ev = 'new' then
      select array_agg(distinct u) into users from (
        select o.created_by u
        union select m2.id from members m2 where o.club_id is not null and m2.club_id = o.club_id and m2.role in ('admin','coach')) x;
      en_t := 'New application'; es_t := 'Nueva solicitud';
      en_b := coalesce(pname, 'A player') || ' applied to ' || coalesce(o.title, 'your listing') || '.';
      es_b := coalesce(pname, 'Un jugador') || ' se inscribió en ' || coalesce(o.title, 'tu anuncio') || '.';
      d := jsonb_build_object('v', 'oppapps', 'opp', a.opp_id);
    else
      select array_agg(distinct u) into users from (select a.applied_by u union select push_family(a.player_id)) x;
      en_t := case q.ev when 'accepted' then 'Application accepted' else 'Application update' end;
      es_t := case q.ev when 'accepted' then 'Solicitud aceptada' else 'Novedad de la solicitud' end;
      en_b := coalesce(o.title, 'The listing') || ': ' || coalesce(pname, 'your player') || case q.ev when 'accepted' then ' was accepted.' else ' was not selected this time.' end;
      es_b := coalesce(o.title, 'El anuncio') || ': ' || coalesce(pname, 'tu jugador') || case q.ev when 'accepted' then ' fue aceptado.' else ' no fue seleccionado esta vez.' end;
      d := jsonb_build_object('v', 'opps');
    end if;

  elsif q.kind = 'recruit_interest' then
    select * into ri from recruit_interest where id = q.rid; if not found then return null; end if;
    select array_agg(u) into users from push_family(ri.player_id) u;
    en_t := case ri.section when 'college' then 'A college coach reached out' when 'pro' then 'A scout reached out' else 'A club reached out' end;
    es_t := case ri.section when 'college' then 'Un entrenador universitario te escribió' when 'pro' then 'Un ojeador te escribió' else 'Un club te escribió' end;
    en_b := coalesce(nullif(ri.coach_name, ''), who) || coalesce(' (' || nullif(ri.school, '') || ')', '') || ' sent a message about ' || coalesce(nullif(ri.player_name, ''), 'your player') || '.';
    es_b := coalesce(nullif(ri.coach_name, ''), who) || coalesce(' (' || nullif(ri.school, '') || ')', '') || ' envió un mensaje sobre ' || coalesce(nullif(ri.player_name, ''), 'tu jugador') || '.';
    d := jsonb_build_object('v', 'recruit', 'sec', ri.section);

  elsif q.kind = 'reviews' then
    select * into rv from reviews where id = q.rid; if not found then return null; end if;
    select name into pname from players where id = rv.player_id;
    select array_agg(u) into users from push_family(rv.player_id) u;
    en_t := 'New player review'; es_t := 'Nueva evaluación';
    en_b := coalesce(nullif(rv.coach_name, ''), who) || ' added a review for ' || coalesce(pname, 'your player') || '.';
    es_b := coalesce(nullif(rv.coach_name, ''), who) || ' agregó una evaluación de ' || coalesce(pname, 'tu jugador') || '.';
    d := jsonb_build_object('v', 'review', 'player', rv.player_id);

  elsif q.kind = 'join_requests' then
    select * into jr from join_requests where id = q.rid; if not found then return null; end if;
    if q.ev = 'new' then
      select array_agg(distinct u) into users from (
        select id u from members where club_id = jr.club_id and role = 'admin'
        union select tc.member_id from team_coaches tc where jr.team_id is not null and tc.team_id = jr.team_id) x;
      en_t := 'Request to join'; es_t := 'Solicitud para unirse';
      en_b := coalesce(nullif(jr.player_name, ''), 'A player') || ' asked to join ' || coalesce(nullif(jr.team_name, ''), nullif(jr.club_name, ''), 'your club') || '.';
      es_b := coalesce(nullif(jr.player_name, ''), 'Un jugador') || ' pidió unirse a ' || coalesce(nullif(jr.team_name, ''), nullif(jr.club_name, ''), 'tu club') || '.';
      d := jsonb_build_object('v', 'roster');
    else
      users := array[jr.requested_by];
      en_t := coalesce(nullif(jr.club_name, ''), 'Your club'); es_t := coalesce(nullif(jr.club_name, ''), 'Tu club');
      en_b := case q.ev when 'approved' then coalesce(nullif(jr.player_name, ''), 'Your player') || ' joined ' || coalesce(nullif(jr.decided_team_name, ''), 'the team') || '.'
                       else 'The request for ' || coalesce(nullif(jr.player_name, ''), 'your player') || ' wasn''t accepted.' end;
      es_b := case q.ev when 'approved' then coalesce(nullif(jr.player_name, ''), 'Tu jugador') || ' se unió a ' || coalesce(nullif(jr.decided_team_name, ''), 'el equipo') || '.'
                       else 'La solicitud de ' || coalesce(nullif(jr.player_name, ''), 'tu jugador') || ' no fue aceptada.' end;
      d := jsonb_build_object('v', 'dash');
    end if;
  else
    return null;
  end if;

  -- never the person who did it, and never someone who blocked them
  select array_agg(u) into users from unnest(coalesce(users, '{}')) u
   where u is not null and u is distinct from q.actor
     and not exists (select 1 from user_blocks b where b.blocker = u and b.blocked = q.actor);
  if users is null or cardinality(users) = 0 then return null; end if;
  return jsonb_build_object('users', to_jsonb(users),
    'en', jsonb_build_object('t', push_cut(en_t, 80), 'b', push_cut(en_b, 180)),
    'es', jsonb_build_object('t', push_cut(es_t, 80), 'b', push_cut(es_b, 180)),
    'data', d || jsonb_build_object('k', q.kind));
end $$;

-- the sender claims waiting events in one step, so two wake-ups never send the same one twice
create or replace function public.push_claim(lim int default 50)
returns setof push_queue language sql security definer set search_path = public as $$
  update push_queue set claimed_at = now()
   where id in (select id from push_queue where claimed_at is null order by id limit lim for update skip locked)
  returning *;
$$;
create or replace function public.push_tidy() returns void language sql security definer set search_path = public as $$
  delete from push_queue where created_at < now() - interval '3 days';
$$;

revoke all on function public.push_family(uuid) from public, anon, authenticated;
revoke all on function public.push_staff_for(uuid) from public, anon, authenticated;
revoke all on function public.push_name(uuid) from public, anon, authenticated;
revoke all on function public.push_payload(bigint) from public, anon, authenticated;
revoke all on function public.push_claim(int) from public, anon, authenticated;
revoke all on function public.push_tidy() from public, anon, authenticated;
grant execute on function public.push_payload(bigint) to service_role;
grant execute on function public.push_claim(int) to service_role;
grant execute on function public.push_tidy() to service_role;
