-- NextPass update 032: tactics (Training -> Tactics)
-- Paste into Supabase -> SQL Editor -> New query -> Run. Safe to run more than once.
-- Coaches save tactical boards: format, formations, where each jersey stands, runs and passes,
-- and the game plan. Only coaches and admins in the club can see or change them.

create table if not exists public.team_tactics (
  id             uuid primary key default gen_random_uuid(),
  club_id        uuid not null references public.clubs(id) on delete cascade,
  team_id        uuid references public.teams(id) on delete set null,
  title          text not null check (char_length(title) between 1 and 100),
  format         text not null default '11v11' check (format in ('7v7','9v9','11v11')),
  formation      text not null default '' check (char_length(formation) <= 20),
  opp_formation  text check (char_length(opp_formation) <= 20),
  attack_style   text not null default 'build' check (char_length(attack_style) <= 20),
  defend_style   text not null default 'mid' check (char_length(defend_style) <= 20),
  board          jsonb not null default '{}'::jsonb check (jsonb_typeof(board) = 'object' and pg_column_size(board) <= 24000),
  notes          text not null default '' check (char_length(notes) <= 2000),
  created_by     uuid references auth.users(id) on delete set null default auth.uid(),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists team_tactics_club_idx on public.team_tactics (club_id);
create index if not exists team_tactics_team_idx on public.team_tactics (team_id);

alter table public.team_tactics enable row level security;

drop policy if exists team_tactics_read on public.team_tactics;
create policy team_tactics_read on public.team_tactics for select to authenticated
  using (club_id = my_club() and is_staff());

drop policy if exists team_tactics_insert on public.team_tactics;
create policy team_tactics_insert on public.team_tactics for insert to authenticated
  with check (club_id = my_club() and is_staff()
    and (team_id is null or exists (select 1 from public.teams t where t.id = team_id and t.club_id = my_club())));

drop policy if exists team_tactics_update on public.team_tactics;
create policy team_tactics_update on public.team_tactics for update to authenticated
  using (club_id = my_club() and is_staff())
  with check (club_id = my_club() and is_staff()
    and (team_id is null or exists (select 1 from public.teams t where t.id = team_id and t.club_id = my_club())));

drop policy if exists team_tactics_delete on public.team_tactics;
create policy team_tactics_delete on public.team_tactics for delete to authenticated
  using (club_id = my_club() and is_staff() and (created_by = auth.uid() or is_admin()));

-- read-only when the club hasn't paid (update 031)
do $$ begin
  if exists (select 1 from pg_proc where proname = 'require_paid_club') then
    drop trigger if exists team_tactics_paid on public.team_tactics;
    create trigger team_tactics_paid before insert on public.team_tactics for each row execute function public.require_paid_club();
    drop trigger if exists team_tactics_paid_edit on public.team_tactics;
    create trigger team_tactics_paid_edit before update on public.team_tactics for each row execute function public.require_paid_club();
  end if;
end $$;

do $$ begin
  begin alter publication supabase_realtime add table public.team_tactics; exception when duplicate_object then null; end;
end $$;

-- Done. You should see "Success. No rows returned".
