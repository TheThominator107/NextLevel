-- NextPass update 034: a team's own position instructions
-- Paste into Supabase -> SQL Editor -> New query -> Run. Safe to run more than once.
-- A coach can save edited position instructions as the team's standard (for one position and
-- level) without saving a whole tactic. Every board for that team then starts from them.
-- Seen by the club admin, the team's coaches, and the team's players and parents (as tactics).
-- Needs update 033 (coaches_team, family_on_team).

create table if not exists public.team_instructions (
  id          uuid primary key default gen_random_uuid(),
  club_id     uuid not null references public.clubs(id) on delete cascade,
  team_id     uuid not null references public.teams(id) on delete cascade,
  pos         text not null check (char_length(pos) between 1 and 4),
  level       text not null check (level in ('beginner','intermediate','advanced')),
  goal        text not null default '' check (char_length(goal) <= 200),
  ball        jsonb not null default '[]'::jsonb check (jsonb_typeof(ball) = 'array' and jsonb_array_length(ball) <= 8),
  no_ball     jsonb not null default '[]'::jsonb check (jsonb_typeof(no_ball) = 'array' and jsonb_array_length(no_ball) <= 8),
  moves       jsonb not null default '[]'::jsonb check (jsonb_typeof(moves) = 'array' and jsonb_array_length(moves) <= 8),
  updated_by  uuid references auth.users(id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (team_id, pos, level)
);
create index if not exists team_instructions_club_idx on public.team_instructions (club_id);

alter table public.team_instructions enable row level security;

drop policy if exists team_instructions_read on public.team_instructions;
create policy team_instructions_read on public.team_instructions for select to authenticated
  using (coaches_team(team_id) or family_on_team(team_id));

drop policy if exists team_instructions_insert on public.team_instructions;
create policy team_instructions_insert on public.team_instructions for insert to authenticated
  with check (club_id = my_club() and coaches_team(team_id));

drop policy if exists team_instructions_update on public.team_instructions;
create policy team_instructions_update on public.team_instructions for update to authenticated
  using (club_id = my_club() and coaches_team(team_id))
  with check (club_id = my_club() and coaches_team(team_id));

drop policy if exists team_instructions_delete on public.team_instructions;
create policy team_instructions_delete on public.team_instructions for delete to authenticated
  using (club_id = my_club() and coaches_team(team_id));

-- read-only when the club hasn't paid (update 031)
do $$ begin
  if exists (select 1 from pg_proc where proname = 'require_paid_club') then
    drop trigger if exists team_instructions_paid on public.team_instructions;
    create trigger team_instructions_paid before insert on public.team_instructions for each row execute function public.require_paid_club();
    drop trigger if exists team_instructions_paid_edit on public.team_instructions;
    create trigger team_instructions_paid_edit before update on public.team_instructions for each row execute function public.require_paid_club();
  end if;
end $$;

do $$ begin
  begin alter publication supabase_realtime add table public.team_instructions; exception when duplicate_object then null; end;
end $$;

-- Done. You should see "Success. No rows returned".
