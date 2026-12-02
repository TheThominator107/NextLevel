-- NextPass update 038: Team Highlights
-- Paste into Supabase -> SQL Editor -> New query -> Run. Safe to run more than once.
-- Coaches post soccer content for a team (match photos, goal and highlight clips, game film,
-- team documents, or links to YouTube, Hudl, Veo and so on) on the team page. The team's
-- coaches, the club admin and the team's players and parents see it; nobody else does.
-- Files go in a PRIVATE storage bucket, 'team-media', in a folder named by team id, and the app
-- shows them through short-lived signed links.

create table if not exists public.team_highlights (
  id          uuid primary key default gen_random_uuid(),
  club_id     uuid not null references public.clubs(id) on delete cascade,
  team_id     uuid not null references public.teams(id) on delete cascade,
  kind        text not null check (kind in ('photo','video','file','link')),
  title       text not null default '' check (char_length(title) <= 100),
  caption     text not null default '' check (char_length(caption) <= 1000),
  asset       text check (asset is null or char_length(asset) <= 200),
  link        text check (link is null or (char_length(link) <= 500 and link ~* '^https://')),
  mime        text not null default '' check (char_length(mime) <= 60),
  size        bigint,
  created_by  uuid default auth.uid(),
  created_at  timestamptz not null default now(),
  check ((kind = 'link' and link is not null and asset is null) or (kind <> 'link' and asset is not null and link is null))
);
create index if not exists team_highlights_team on public.team_highlights (team_id, created_at desc);
alter table public.team_highlights enable row level security;

drop policy if exists team_highlights_read on public.team_highlights;
create policy team_highlights_read on public.team_highlights for select to authenticated
  using (coaches_team(team_id) or family_on_team(team_id));
drop policy if exists team_highlights_insert on public.team_highlights;
create policy team_highlights_insert on public.team_highlights for insert to authenticated
  with check (club_id = my_club() and coaches_team(team_id) and created_by = auth.uid()
              and (asset is null or split_part(asset, '/', 1) = team_id::text));
drop policy if exists team_highlights_update on public.team_highlights;
create policy team_highlights_update on public.team_highlights for update to authenticated
  using (coaches_team(team_id)) with check (coaches_team(team_id) and (asset is null or split_part(asset, '/', 1) = team_id::text));
drop policy if exists team_highlights_delete on public.team_highlights;
create policy team_highlights_delete on public.team_highlights for delete to authenticated
  using (coaches_team(team_id));

-- read-only when the club hasn't paid (update 031)
do $$ begin
  if exists (select 1 from pg_proc where proname = 'require_paid_club') then
    drop trigger if exists team_highlights_paid on public.team_highlights;
    create trigger team_highlights_paid before insert on public.team_highlights for each row execute function public.require_paid_club();
    drop trigger if exists team_highlights_paid_edit on public.team_highlights;
    create trigger team_highlights_paid_edit before update on public.team_highlights for each row execute function public.require_paid_club();
  end if;
end $$;

do $$ begin
  begin alter publication supabase_realtime add table public.team_highlights; exception when duplicate_object then null; end;
end $$;

-- ---------- private storage for the files ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('team-media', 'team-media', false, 52428800,
        array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime','application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- the team a file belongs to: its folder (null if the folder isn't a team id)
create or replace function public.team_media_team(obj text) returns uuid
language plpgsql immutable as $$
begin return split_part(obj, '/', 1)::uuid; exception when others then return null; end $$;
grant execute on function public.team_media_team(text) to authenticated;

drop policy if exists team_media_insert on storage.objects;
create policy team_media_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'team-media' and coaches_team(public.team_media_team(name)));
drop policy if exists team_media_select on storage.objects;
create policy team_media_select on storage.objects for select to authenticated
  using (bucket_id = 'team-media' and (coaches_team(public.team_media_team(name)) or family_on_team(public.team_media_team(name))));
drop policy if exists team_media_delete on storage.objects;
create policy team_media_delete on storage.objects for delete to authenticated
  using (bucket_id = 'team-media' and coaches_team(public.team_media_team(name)));

-- Done. You should see "Success. No rows returned".
