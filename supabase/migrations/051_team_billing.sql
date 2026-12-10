-- NextPass update 051: every team is paid for by a coach or the club admin, and team limits
--
--   * Any coach (or the club admin) can pay for the teams they choose, with their own card.
--     teams.paid_by says who pays for a team. Each payer has one subscription for all their
--     teams (members.team_* fields, set only by the billing function and the Stripe webhook).
--   * The price per team follows the club's number of paid teams, whoever pays:
--     1-9 teams $14.99, 10-29 teams $12.99, 30+ teams $9.99 (a month; yearly is 10% off).
--     The billing function moves every payer in the club to the new price automatically.
--   * After the club's free trial, a team that nobody pays for is read-only (see team_paid).
--     The club as a whole keeps working while at least one team is paid.
--   * A team holds at most 25 players and 3 coaches.

-- ---------- who pays ----------------------------------------------------------------
alter table public.teams add column if not exists paid_by uuid references public.members(id) on delete set null;
create index if not exists teams_paid_by on public.teams (paid_by);

alter table public.members add column if not exists team_sub_id               text;
alter table public.members add column if not exists team_billing_status       text;
alter table public.members add column if not exists team_interval             text;
alter table public.members add column if not exists team_period_end           timestamptz;
alter table public.members add column if not exists team_cancel_at_period_end boolean not null default false;

-- only the billing function and the webhook (no signed-in user) change payment fields
create or replace function public.member_billing_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not is_platform_admin() and (
       new.family_plan is distinct from old.family_plan
    or new.family_billing_status is distinct from old.family_billing_status
    or new.family_interval is distinct from old.family_interval
    or new.family_period_end is distinct from old.family_period_end
    or new.family_cancel_at_period_end is distinct from old.family_cancel_at_period_end
    or new.stripe_customer_id is distinct from old.stripe_customer_id
    or new.stripe_subscription_id is distinct from old.stripe_subscription_id
    or new.team_sub_id is distinct from old.team_sub_id
    or new.team_billing_status is distinct from old.team_billing_status
    or new.team_interval is distinct from old.team_interval
    or new.team_period_end is distinct from old.team_period_end
    or new.team_cancel_at_period_end is distinct from old.team_cancel_at_period_end) then
    raise exception 'Payments are started and stopped through checkout. Open Pricing to pay for a team.';
  end if;
  return new;
end $$;

create or replace function public.team_payer_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not is_platform_admin() then
    if tg_op = 'INSERT' then new.paid_by := null;
    elsif new.paid_by is distinct from old.paid_by then
      raise exception 'Who pays for a team is set through Pricing.';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists teams_payer_guard on public.teams;
create trigger teams_payer_guard before insert or update on public.teams
  for each row execute function public.team_payer_guard();

-- ---------- what's paid -------------------------------------------------------------
create or replace function public.payer_live(mid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select team_billing_status in ('active','trialing','past_due') from members where id = mid), false)
$$;

-- the club as a whole: pending approval, free (comped), an old club-wide plan, or the free trial
create or replace function public.club_paid_base(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select c.status <> 'approved'
                       or c.billing_status in ('active','trialing','past_due','comped')
                       or (c.trial_ends_at is not null and c.trial_ends_at > now())
                   from clubs c where c.id = cid), true)
$$;
-- the club keeps working (club drills, opportunities, messages) while it's covered or any team is paid
create or replace function public.club_paid(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select club_paid_base(cid) or exists (select 1 from teams t where t.club_id = cid and payer_live(t.paid_by))
$$;
create or replace function public.team_paid(tid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select club_paid_base(t.club_id) or payer_live(t.paid_by) from teams t where t.id = tid), true)
$$;
grant execute on function public.club_paid(uuid), public.team_paid(uuid) to authenticated;
revoke execute on function public.payer_live(uuid), public.club_paid_base(uuid) from anon;

-- the price tier for the club: by the number of teams someone pays for
create or replace function public.club_rate(cid uuid) returns text
language sql stable security definer set search_path = public as $$
  select case when n >= 30 then 't50' when n >= 10 then 't20' else 'team' end
  from (select count(*) n from teams t where t.club_id = cid and payer_live(t.paid_by)) x
$$;
grant execute on function public.club_rate(uuid) to authenticated;

-- ---------- read-only: by team where there is one, otherwise by club -------------------
create or replace function public.require_paid_club() returns trigger
language plpgsql security definer set search_path = public as $$
declare j jsonb := to_jsonb(new); tid uuid;
begin
  if auth.uid() is null or is_platform_admin() then return new; end if;
  tid := nullif(j->>'team_id', '')::uuid;
  if tid is null and nullif(j->>'player_id', '') is not null then
    select team_id into tid from players where id = (j->>'player_id')::uuid;
  end if;
  if tid is not null then
    if not team_paid(tid) then
      raise exception 'This team isn''t paid for, so it''s read-only. Any coach on the team or your club admin can pay for it in Pricing.';
    end if;
  elsif nullif(j->>'club_id', '') is not null and not club_paid((j->>'club_id')::uuid) then
    raise exception 'Your club''s free trial has ended and no team is paid for, so the club is read-only. Pay for a team in Pricing.';
  end if;
  return new;
end $$;
-- a new team can always be added (so it can be paid for); it's read-only until it is
drop trigger if exists teams_paid on public.teams;

-- ---------- 25 players and 3 coaches per team ------------------------------------------
create or replace function public.team_player_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.team_id is not null and (tg_op = 'INSERT' or new.team_id is distinct from old.team_id)
     and (select count(*) from players where team_id = new.team_id and id <> new.id) >= 25 then
    raise exception 'This team is full (25 players).';
  end if;
  return new;
end $$;
drop trigger if exists players_team_limit on public.players;
create trigger players_team_limit before insert or update of team_id on public.players
  for each row execute function public.team_player_limit();

create or replace function public.team_request_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.team_id is not null and (select count(*) from players where team_id = new.team_id) >= 25 then
    raise exception 'This team is full (25 players). Ask the coach about another team.';
  end if;
  return new;
end $$;
drop trigger if exists join_requests_team_limit on public.join_requests;
create trigger join_requests_team_limit before insert on public.join_requests
  for each row execute function public.team_request_limit();

create or replace function public.team_coach_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from team_coaches where team_id = new.team_id and member_id <> new.member_id) >= 3 then
    raise exception 'This team already has 3 coaches.';
  end if;
  return new;
end $$;
drop trigger if exists team_coaches_limit on public.team_coaches;
create trigger team_coaches_limit before insert on public.team_coaches
  for each row execute function public.team_coach_limit();

-- Done.
