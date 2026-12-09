-- NextPass update 049: pre-launch "Coming soon" mode and the launch email list
--
-- While site_settings 'prelaunch' is true:
--   * signed-out visitors see the Coming soon page (the site reads site_status())
--   * no new accounts can be made; existing accounts still sign in
--   * visitors can leave their email for launch day (join_waitlist)
-- Launch day:  update public.site_settings set value = 'false' where key = 'prelaunch';
-- To add an account by hand before launch (Supabase dashboard > Add user), first run
--   update public.site_settings set value = 'true' where key = 'allow_new_accounts';
-- and set it back to 'false' afterwards.

create table if not exists public.site_settings (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.site_settings enable row level security;   -- no policies: read through site_status()
insert into public.site_settings (key, value) values ('prelaunch', 'true'), ('allow_new_accounts', 'false')
  on conflict (key) do nothing;

create or replace function public.site_flag(p_key text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select value = 'true'::jsonb from public.site_settings where key = p_key), false)
$$;
revoke all on function public.site_flag(text) from public, anon, authenticated;

create or replace function public.site_status() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('prelaunch', public.site_flag('prelaunch'))
$$;
revoke all on function public.site_status() from public;
grant execute on function public.site_status() to anon, authenticated;

-- no new accounts before launch (sign-up, Apple, invites); existing accounts are untouched
create or replace function public.block_prelaunch_signup() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.site_flag('prelaunch') and not public.site_flag('allow_new_accounts') then
    raise exception 'NextPass is not open for new accounts yet' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function public.block_prelaunch_signup() from public, anon, authenticated;
drop trigger if exists block_prelaunch_signup on auth.users;
create trigger block_prelaunch_signup before insert on auth.users
  for each row execute function public.block_prelaunch_signup();

-- the launch email list
create table if not exists public.launch_waitlist (
  id         bigint generated always as identity primary key,
  email      text not null check (char_length(email) between 5 and 254 and email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  role       text not null default 'other' check (role in ('coach','club','parent','player','other')),
  lang       text not null default 'en' check (lang in ('en','es')),
  created_at timestamptz not null default now()
);
create unique index if not exists launch_waitlist_email on public.launch_waitlist (lower(email));
alter table public.launch_waitlist enable row level security;   -- no policies: written by join_waitlist, read by staff

create or replace function public.join_waitlist(p_email text, p_role text default 'other', p_lang text default 'en') returns boolean
language plpgsql security definer set search_path = public as $$
declare e text := lower(btrim(coalesce(p_email, '')));
begin
  if e !~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' or char_length(e) > 254 then
    raise exception 'Enter a valid email address' using errcode = '22023';
  end if;
  -- a simple brake on floods
  if (select count(*) from public.launch_waitlist where created_at > now() - interval '1 minute') >= 30 then
    raise exception 'Too many sign-ups right now. Try again in a minute.' using errcode = 'P0001';
  end if;
  insert into public.launch_waitlist (email, role, lang)
  values (e, case when p_role in ('coach','club','parent','player') then p_role else 'other' end,
             case when p_lang = 'es' then 'es' else 'en' end)
  on conflict ((lower(email))) do nothing;
  return true;
end $$;
revoke all on function public.join_waitlist(text, text, text) from public;
grant execute on function public.join_waitlist(text, text, text) to anon, authenticated;

create or replace function public.waitlist_list() returns table (email text, role text, lang text, since timestamptz)
language sql stable security definer set search_path = public as $$
  select w.email, w.role, w.lang, w.created_at from public.launch_waitlist w
  where public.is_platform_admin() order by w.created_at desc
$$;
revoke all on function public.waitlist_list() from public, anon;
grant execute on function public.waitlist_list() to authenticated;
