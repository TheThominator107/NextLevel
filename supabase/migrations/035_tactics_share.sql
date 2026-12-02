-- NextPass update 035: share a saved tactic with the team
-- Paste into Supabase -> SQL Editor -> New query -> Run. Safe to run more than once.
-- A saved tactic is now private to the team's coaches and the club admin until a coach clicks
-- "Share with team". Shared tactics show on the Tactics page for that team's players and parents.
-- Tactics saved before this update stay shared, so families keep seeing what they already saw.

alter table public.team_tactics add column if not exists shared boolean not null default true;
alter table public.team_tactics alter column shared set default false;
alter table public.team_tactics add column if not exists shared_at timestamptz;

drop policy if exists team_tactics_read on public.team_tactics;
create policy team_tactics_read on public.team_tactics for select to authenticated
  using ((team_id is not null and (coaches_team(team_id) or (shared and family_on_team(team_id))))
         or (team_id is null and club_id = my_club() and (created_by = auth.uid() or is_admin())));

-- Done. You should see "Success. No rows returned".
