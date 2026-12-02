-- NextPass update 036: club plans are priced per team, with a minimum number of teams
-- Paste into Supabase -> SQL Editor -> New query -> Run. Safe to run more than once.
--   Club     $14.99 a team a month, any number of teams
--   Club 15  $12.99 a team a month, minimum 15 teams   (plan key 't20')
--   Club 30   $9.99 a team a month, minimum 30 teams   (plan key 't50')
--   Club 50   $7.99 a team a month, minimum 50 teams   (plan key 'unlimited')
-- No plan has a maximum any more, so the limits from update 026 come off. A club below its plan's
-- minimum is billed for the minimum (that's handled by the billing function, not the database).

drop trigger if exists teams_limit on public.teams;
drop trigger if exists clubs_plan_limit on public.clubs;
drop function if exists public.team_limit_check();
drop function if exists public.club_plan_check();

-- Done. You should see "Success. No rows returned".
