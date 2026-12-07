-- NextPass update 042: Terms / Privacy agreement and newsletter sign-up
-- Paste into Supabase -> SQL Editor -> New query -> Run. Safe to run more than once.
-- New accounts must agree to the Terms of Use and Privacy Policy; the newsletter is optional.
-- The sign-up form sends the answers with the new account, and this records them in account_consents.

create table if not exists public.account_consents (
  user_id uuid primary key references auth.users(id) on delete cascade,
  terms_version text,
  terms_accepted_at timestamptz,
  newsletter boolean not null default false,
  newsletter_updated_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.account_consents enable row level security;

drop policy if exists consents_own_read on public.account_consents;
create policy consents_own_read on public.account_consents for select using (user_id = auth.uid() or public.is_platform_admin());
drop policy if exists consents_own_insert on public.account_consents;
create policy consents_own_insert on public.account_consents for insert with check (user_id = auth.uid());
drop policy if exists consents_own_update on public.account_consents;
create policy consents_own_update on public.account_consents for update using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Record the sign-up answers when the account is created. Never blocks a sign-up if something goes wrong.
create or replace function public.record_signup_consent() returns trigger
language plpgsql security definer set search_path = public as $$
declare m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  begin
    if m ? 'terms_version' then
      insert into public.account_consents (user_id, terms_version, terms_accepted_at, newsletter, newsletter_updated_at)
      values (new.id, m->>'terms_version', now(), coalesce((m->>'newsletter')::boolean, false), now())
      on conflict (user_id) do nothing;
    end if;
  exception when others then null;
  end;
  return new;
end $$;
drop trigger if exists on_auth_user_consent on auth.users;
create trigger on_auth_user_consent after insert on auth.users for each row execute function public.record_signup_consent();

-- Newsletter list for NextPass staff (current email of everyone subscribed)
create or replace function public.newsletter_subscribers() returns table (email text, since timestamptz)
language sql security definer set search_path = public as $$
  select u.email::text, c.newsletter_updated_at
  from public.account_consents c join auth.users u on u.id = c.user_id
  where c.newsletter and public.is_platform_admin()
  order by c.newsletter_updated_at desc;
$$;
revoke all on function public.newsletter_subscribers() from public, anon;
grant execute on function public.newsletter_subscribers() to authenticated;
revoke all on function public.record_signup_consent() from public, anon, authenticated;

-- Done. You should see "Success. No rows returned".
