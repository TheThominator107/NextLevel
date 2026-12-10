-- NextPass update 052: club plan discount by choice, not automatically
--   * Every team is billed at the Team price ($14.99) by whoever pays for it.
--   * When a club reaches 10 (or 30) teams, the club admin is told once by email and in NextPass
--     (discount_notified remembers the last threshold told), and can move every team onto one
--     subscription in their name at the Club Limited / Club Unlimited price (club_payer = that admin).
--     The coaches' own subscriptions then end.
alter table public.clubs add column if not exists club_payer uuid references public.members(id) on delete set null;
alter table public.clubs add column if not exists discount_notified int not null default 0;

-- club billing fields stay with the billing function and the webhook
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
    or new.stripe_subscription_id is distinct from old.stripe_subscription_id
    or new.club_payer is distinct from old.club_payer
    or new.discount_notified is distinct from old.discount_notified) then
    raise exception 'Plans and payments are changed through checkout. Open Settings > Billing.';
  end if;
  return new;
end $$;

-- update 051 priced by paid teams automatically; now the club's price only changes when the admin moves to a club plan
create or replace function public.club_rate(cid uuid) returns text
language sql stable security definer set search_path = public as $$
  select case when c.club_payer is not null and c.plan in ('t20','t50') then c.plan else 'team' end from clubs c where c.id = cid
$$;
