-- NextPass update 050: club-level jobs belong to the club admin (the account that created the club).
-- Already admin-only before this: editing the club, removing coaches, assigning other coaches to teams.
-- Now also admin-only: deleting a team (it was any coach). Coaches can still add teams and join or leave a team themselves.
drop policy if exists teams_del on public.teams;
create policy teams_del on public.teams for delete to authenticated using (club_id = my_club() and is_admin());
