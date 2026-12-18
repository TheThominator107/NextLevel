-- NextPass update 055: tryouts, combines and ID camps found online every week
-- Paste into Supabase -> SQL Editor -> New query -> Run. Safe to run more than once.
-- Every Monday morning the database queues one scan per topic and wakes the edge function
-- "find-opportunities". It searches the web with Claude, checks each sign-up link and
-- saves what it finds here. Families see these under Recruiting, marked "Found online".
-- The function only works through scans queued here, so a call from anywhere else
-- can't start a search (or cost anything).

create table if not exists public.web_opportunities (
  id          uuid primary key default gen_random_uuid(),
  section     text not null check (section in ('pro','college','youth')),
  kind        text not null check (kind in ('tryout','combine','showcase','id_camp','camp','tournament','other')),
  title       text not null check (char_length(title) between 1 and 140),
  host        text not null default '' check (char_length(host) <= 160),
  starts_on   date not null,
  ends_on     date,
  location    text not null default '' check (char_length(location) <= 160),
  ages        text not null default '' check (char_length(ages) <= 60),
  gender      text not null default 'Any' check (gender in ('Boys','Girls','Any')),
  cost        text not null default '' check (char_length(cost) <= 60),
  link        text not null check (char_length(link) <= 500 and link ~* '^https?://[^ ]+$'),
  details     text not null default '' check (char_length(details) <= 400),
  hidden      boolean not null default false,          -- NextPass staff can hide a bad listing
  found_at    timestamptz not null default now(),
  last_seen   timestamptz not null default now(),
  constraint web_opportunities_dates check (ends_on is null or ends_on >= starts_on),
  constraint web_opportunities_unique unique (link, starts_on)
);
create index if not exists web_opportunities_starts on public.web_opportunities (starts_on);

alter table public.web_opportunities enable row level security;
drop policy if exists webopps_read on public.web_opportunities;
create policy webopps_read on public.web_opportunities for select to authenticated
  using (not hidden or is_platform_admin());
drop policy if exists webopps_hide on public.web_opportunities;
create policy webopps_hide on public.web_opportunities for update to authenticated
  using (is_platform_admin()) with check (is_platform_admin());
revoke all on public.web_opportunities from anon;
grant select on public.web_opportunities to authenticated;
grant update (hidden) on public.web_opportunities to authenticated;

-- one row per topic per day: what was searched and what came of it
create table if not exists public.web_scans (
  id          uuid primary key default gen_random_uuid(),
  topic       text not null,
  status      text not null default 'queued' check (status in ('queued','running','done','failed')),
  queued_at   timestamptz not null default now(),
  started_at  timestamptz,
  finished_at timestamptz,
  found       int not null default 0,
  added       int not null default 0,
  note        text not null default ''
);
create index if not exists web_scans_queued on public.web_scans (status, queued_at);
alter table public.web_scans enable row level security;
drop policy if exists webscans_read on public.web_scans;
create policy webscans_read on public.web_scans for select to authenticated using (is_platform_admin());
revoke all on public.web_scans from anon;
grant select on public.web_scans to authenticated;

-- the edge function (service role) takes the next queued scan; stuck ones fail after 20 minutes
create or replace function public.claim_web_scan() returns public.web_scans
language plpgsql security definer set search_path = public as $$
declare r web_scans;
begin
  update web_scans set status = 'failed', finished_at = now(), note = 'Timed out'
    where status = 'running' and started_at < now() - interval '20 minutes';
  update web_scans set status = 'running', started_at = now()
    where id = (select id from web_scans where status = 'queued' and queued_at > now() - interval '1 day'
                order by queued_at limit 1 for update skip locked)
    returning * into r;
  return r;
end $$;
revoke all on function public.claim_web_scan() from public, anon, authenticated;
grant execute on function public.claim_web_scan() to service_role;

-- wake the edge function (it does one queued scan per call)
create or replace function public.wake_web_scan() returns void
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from web_scans where status = 'queued' and queued_at > now() - interval '1 day') then
    perform net.http_post(
      url := 'https://acooqawdftsqbdrxgepc.supabase.co/functions/v1/find-opportunities',
      body := '{}'::jsonb,
      headers := '{"Content-Type":"application/json"}'::jsonb,
      timeout_milliseconds := 5000);
  end if;
end $$;
revoke all on function public.wake_web_scan() from public, anon, authenticated;

-- queue today's topics (the list of topics lives in the edge function; these are their keys)
create or replace function public.queue_web_scans() returns void
language plpgsql security definer set search_path = public as $$
declare t text;
begin
  foreach t in array array['pro-major','pro-semipro','college-men','college-women','college-showcase',
                           'youth-mlsnext','youth-ecnl','youth-ga-npl'] loop
    if not exists (select 1 from web_scans where topic = t and queued_at > now() - interval '20 hours') then
      insert into web_scans (topic) values (t);
    end if;
  end loop;
  delete from web_scans where queued_at < now() - interval '60 days';
  delete from web_opportunities where coalesce(ends_on, starts_on) < current_date - 30;
  perform wake_web_scan();
end $$;
revoke all on function public.queue_web_scans() from public, anon, authenticated;

-- schedule: queue on Mondays at 10:00 UTC (5 am Eastern), then wake the function every 4 minutes
-- until the queue is empty (one topic per call keeps each call well inside its time limit)
create extension if not exists pg_cron;
do $$ begin
  perform cron.unschedule(jobid) from cron.job where jobname in ('np-queue-web-scans','np-wake-web-scan');
  perform cron.schedule('np-queue-web-scans', '0 10 * * 1', 'select public.queue_web_scans()');
  perform cron.schedule('np-wake-web-scan', '*/4 10,11 * * 1', 'select public.wake_web_scan()');
end $$;

-- tournaments too (deep scans of youth events)
alter table public.web_opportunities drop constraint if exists web_opportunities_kind_check;
alter table public.web_opportunities add constraint web_opportunities_kind_check
  check (kind in ('tryout','combine','showcase','id_camp','camp','tournament','other'));
