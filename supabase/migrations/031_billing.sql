-- NextPass update 031: payments with Stripe
-- Paste into Supabase -> SQL Editor -> New query -> Run. Safe to run more than once.
--
--   * Clubs get a 30-day free trial. It starts when NextPass staff approve the club
--     (clubs that already exist when this runs get 30 days from today).
--   * After the trial a club needs a paid plan (monthly or yearly, through Stripe).
--     A club that hasn't paid is read-only: everyone can still see everything, but nothing
--     new can be added (reviews, drills, sessions, messages, teams ...) until the admin pays.
--     While Stripe is retrying a failed payment the club keeps working.
--   * Players without a club pay for Full Access ($4.99 per player a month, or yearly).
--   * Only Stripe (through the stripe-webhook function) can change a club's plan or anyone's
--     payment status. NextPass staff can mark a club as free (no billing) in Approvals.

-- ---------- clubs: billing fields ---------------------------------------------
alter table public.clubs add column if not exists billing_status text not null default 'none';
alter table public.clubs drop constraint if exists clubs_billing_status_ok;
alter table public.clubs add constraint clubs_billing_status_ok check (billing_status in
  ('none','trialing','active','past_due','unpaid','canceled','incomplete','incomplete_expired','paused','comped'));
alter table public.clubs add column if not exists billing_interval text;
alter table public.clubs drop constraint if exists clubs_billing_interval_ok;
alter table public.clubs add constraint clubs_billing_interval_ok check (billing_interval is null or billing_interval in ('month','year'));
alter table public.clubs add column if not exists trial_ends_at        timestamptz;
alter table public.clubs add column if not exists current_period_end   timestamptz;
alter table public.clubs add column if not exists cancel_at_period_end boolean not null default false;
alter table public.clubs add column if not exists stripe_customer_id     text;
alter table public.clubs add column if not exists stripe_subscription_id text;

-- clubs that are already approved get 30 days from today
update public.clubs set trial_ends_at = now() + interval '30 days'
 where trial_ends_at is null and status = 'approved';

-- ---------- members: Full Access billing fields -----------------------------------
alter table public.members add column if not exists family_billing_status text;
alter table public.members add column if not exists family_interval       text;
alter table public.members add column if not exists family_period_end     timestamptz;
alter table public.members add column if not exists family_cancel_at_period_end boolean not null default false;
alter table public.members add column if not exists stripe_customer_id     text;
alter table public.members add column if not exists stripe_subscription_id text;

-- ---------- the trial starts when the club is approved ---------------------------
create or replace function public.club_trial_start() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'approved' and new.trial_ends_at is null
     and (tg_op = 'INSERT' or old.status is distinct from 'approved') then
    new.trial_ends_at := now() + interval '30 days';
  end if;
  return new;
end $$;
drop trigger if exists clubs_trial_start on public.clubs;
create trigger clubs_trial_start before insert or update of status on public.clubs
  for each row execute function public.club_trial_start();

-- ---------- only Stripe (or NextPass staff) change plans and payment status ----------
-- Requests from the app carry a signed-in user; the webhook and the SQL Editor don't.
create or replace function public.club_billing_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not is_platform_admin() and (
       new.plan is distinct from old.plan
    or new.billing_status is distinct from old.billing_status
    or new.billing_interval is distinct from old.billing_interval
    or new.trial_ends_at is distinct from old.trial_ends_at
    or new.current_period_end is distinct from old.current_period_end
    or new.cancel_at_period_end is distinct from old.cancel_at_period_end
    or new.stripe_customer_id is distinct from old.stripe_customer_id
    or new.stripe_subscription_id is distinct from old.stripe_subscription_id) then
    raise exception 'Plans and payments are changed through checkout. Open Pricing to change your plan.';
  end if;
  return new;
end $$;
drop trigger if exists clubs_billing_guard on public.clubs;
create trigger clubs_billing_guard before update on public.clubs
  for each row execute function public.club_billing_guard();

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
    or new.stripe_subscription_id is distinct from old.stripe_subscription_id) then
    raise exception 'Full Access is started and stopped through checkout. Open Home Drills to subscribe.';
  end if;
  return new;
end $$;
drop trigger if exists members_billing_guard on public.members;
create trigger members_billing_guard before update on public.members
  for each row execute function public.member_billing_guard();

-- ---------- is the club paid up (or still in its trial)? --------------------------
create or replace function public.club_paid(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select c.status <> 'approved'                       -- pending clubs are limited by approval instead
                       or c.billing_status in ('active','trialing','past_due','comped')
                       or (c.trial_ends_at is not null and c.trial_ends_at > now())
                   from clubs c where c.id = cid), true)
$$;
grant execute on function public.club_paid(uuid) to authenticated;

-- ---------- read-only when unpaid: nothing new can be added -------------------------
create or replace function public.require_paid_club() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and new.club_id is not null and not is_platform_admin()
     and not club_paid(new.club_id) then
    raise exception 'Your club''s subscription has ended, so the club is read-only. Ask your club admin to renew it in Pricing.';
  end if;
  return new;
end $$;

do $$
declare t text;
begin
  -- new content of any kind
  foreach t in array array['teams','reviews','comments','assignments','drills','team_sessions',
                           'messages','private_messages','message_reactions','meetings','opportunities'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_paid', t);
    execute format('create trigger %I before insert on public.%I for each row execute function public.require_paid_club()', t || '_paid', t);
  end loop;
  -- and coaches editing their reviews and session plans
  foreach t in array array['reviews','team_sessions'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_paid_edit', t);
    execute format('create trigger %I before update on public.%I for each row execute function public.require_paid_club()', t || '_paid_edit', t);
  end loop;
end $$;

-- ---------- families learn whether their club is read-only --------------------------
create or replace function public.family_clubs() returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('id', c.id, 'name', c.name, 'family_access', c.family_access,
                                             'read_only', not club_paid(c.id))), '[]'::json)
  from clubs c where c.id in (select family_club_ids())
$$;

-- ---------- NextPass staff: mark a club as free (no billing) -------------------------
create or replace function public.set_club_free(cid uuid, free boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_platform_admin() then raise exception 'Only NextPass staff can do that.'; end if;
  update clubs set billing_status = case
      when free then 'comped'
      when stripe_subscription_id is not null then 'canceled'
      else 'none' end
   where id = cid;
end $$;
revoke execute on function public.set_club_free(uuid, boolean) from anon;
grant execute on function public.set_club_free(uuid, boolean) to authenticated;

-- ---------- NextPass staff see each club's plan and payment status in Approvals -----
create or replace function public.platform_club_billing() returns json
language sql stable security definer set search_path = public as $$
  select case when not is_platform_admin() then '[]'::json else
    coalesce(json_agg(json_build_object('id', c.id, 'name', c.name, 'plan', c.plan, 'status', c.status,
      'billing_status', c.billing_status, 'billing_interval', c.billing_interval,
      'trial_ends_at', c.trial_ends_at, 'current_period_end', c.current_period_end,
      'teams', (select count(*) from teams t where t.club_id = c.id)) order by c.name), '[]'::json) end
  from clubs c
$$;
revoke execute on function public.platform_club_billing() from anon;
grant execute on function public.platform_club_billing() to authenticated;

-- Done. You should see "Success. No rows returned".
