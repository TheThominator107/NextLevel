-- NextPass update 039: club colors
-- Paste into Supabase -> SQL Editor -> New query -> Run. Safe to run more than once.
-- A club admin can pick two colors in Club settings: a main color (instead of orange) and a
-- second color (instead of blue). Everyone signed in to the club sees the site in them.
-- Empty means the standard NextPass colors. Colors are saved as "#rrggbb".

alter table public.clubs add column if not exists color_primary text;
alter table public.clubs add column if not exists color_secondary text;

alter table public.clubs drop constraint if exists clubs_color_primary_check;
alter table public.clubs add constraint clubs_color_primary_check
  check (color_primary is null or color_primary ~ '^#[0-9a-f]{6}$');
alter table public.clubs drop constraint if exists clubs_color_secondary_check;
alter table public.clubs add constraint clubs_color_secondary_check
  check (color_secondary is null or color_secondary ~ '^#[0-9a-f]{6}$');

-- families read their clubs through family_clubs(); it now includes the colors
create or replace function public.family_clubs() returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('id', c.id, 'name', c.name, 'family_access', c.family_access,
                                             'read_only', not club_paid(c.id),
                                             'color_primary', c.color_primary, 'color_secondary', c.color_secondary)), '[]'::json)
  from clubs c where c.id in (select family_club_ids())
$$;
revoke execute on function public.family_clubs() from public, anon;
grant execute on function public.family_clubs() to authenticated;

-- Done. You should see "Success. No rows returned".
