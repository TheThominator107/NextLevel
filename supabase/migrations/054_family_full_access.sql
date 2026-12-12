-- NextPass update 054: families get Full Access through a paid team, not just any club
-- Paste into Supabase -> SQL Editor -> New query -> Run. Safe to run more than once.
--   * A family has Full Access (the whole Home Drills library, progress, Recruiting and being listed
--     in searches) with their own Full Access plan ($4.99 a month, members.family_plan), or while
--     one of their players is on a team that's paid for: the team's own plan, the club's plan, or the
--     club's free trial (team_paid, update 051).
--   * Being on a club's team that nobody pays for no longer unlocks it.

-- does one of my players play on a paid team?
create or replace function public.family_team_access() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from players p join family_links f on f.player_id = p.id
                 where f.member_id = auth.uid() and p.team_id is not null and team_paid(p.team_id))
$$;
grant execute on function public.family_team_access() to authenticated;

-- Full Access: staff, families on the Full Access plan, or families with a player on a paid team
create or replace function public.has_home_training() returns boolean
language sql stable security definer set search_path = public as $$
  select is_staff()
      or exists (select 1 from members m where m.id = auth.uid() and m.family_plan is not null)
      or family_team_access()
$$;

-- is this player listed in searches? their team is paid for, or their family has Full Access
create or replace function public.player_has_access(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from players where id = pid and team_id is not null and team_paid(team_id))
      or exists (select 1 from family_links f join members m on m.id = f.member_id
                 where f.player_id = pid and m.family_plan is not null)
$$;
