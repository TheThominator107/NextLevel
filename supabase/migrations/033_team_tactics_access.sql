-- NextPass update 033: saved tactics belong to a team
-- Paste into Supabase -> SQL Editor -> New query -> Run. Safe to run more than once.
-- A team's saved tactics can be seen by the club admin, the coaches assigned to that team, and
-- the players and parents on that team. Other coaches and other teams can't see them.
-- Only the club admin and the team's coaches can add or change them.

create or replace function public.coaches_team(tid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_admin() and exists (select 1 from teams t where t.id = tid and t.club_id = my_club())
      or (is_staff() and exists (select 1 from team_coaches tc join teams t on t.id = tc.team_id
                                 where tc.team_id = tid and tc.member_id = auth.uid() and t.club_id = my_club()))
$$;
grant execute on function public.coaches_team(uuid) to authenticated;

create or replace function public.family_on_team(tid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from players p join family_links f on f.player_id = p.id
                 where f.member_id = auth.uid() and p.team_id = tid and p.club_id is not null)
$$;
grant execute on function public.family_on_team(uuid) to authenticated;

drop policy if exists team_tactics_read on public.team_tactics;
create policy team_tactics_read on public.team_tactics for select to authenticated
  using ((team_id is not null and (coaches_team(team_id) or family_on_team(team_id)))
         or (team_id is null and club_id = my_club() and (created_by = auth.uid() or is_admin())));

drop policy if exists team_tactics_insert on public.team_tactics;
create policy team_tactics_insert on public.team_tactics for insert to authenticated
  with check (club_id = my_club() and team_id is not null and coaches_team(team_id));

drop policy if exists team_tactics_update on public.team_tactics;
create policy team_tactics_update on public.team_tactics for update to authenticated
  using (club_id = my_club() and ((team_id is not null and coaches_team(team_id)) or (team_id is null and (created_by = auth.uid() or is_admin()))))
  with check (club_id = my_club() and team_id is not null and coaches_team(team_id));

drop policy if exists team_tactics_delete on public.team_tactics;
create policy team_tactics_delete on public.team_tactics for delete to authenticated
  using (club_id = my_club() and (is_admin() or created_by = auth.uid()));

-- Done. You should see "Success. No rows returned".
