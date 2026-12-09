-- NextPass update 043: scouts list tryouts and events, and coaches and scouts can message a public profile
-- Paste into Supabase -> SQL Editor -> New query -> Run. Safe to run more than once.
-- 1. Approved pro scouts can list opportunities, like club and college coaches already can.
-- 2. Two new kinds of listing: Tournament and Event.
-- 3. College coaches, approved pro scouts and club coaches can message the family behind a live public
--    Recruitment Profile (public, created, player 16 or over), even if the family hasn't turned on search.

-- 1. who can list
create or replace function public.can_list_opportunities() returns boolean
language sql stable security definer set search_path = public as $$
  select is_staff() or is_college() or is_pro()
$$;

-- the "listed by" name: school for college coaches, organization for scouts, club for club coaches
create or replace function public.opportunities_fill() returns trigger
language plpgsql security definer set search_path = public as $$
declare cc record; ps record;
begin
  if tg_op = 'UPDATE' then new.created_by := old.created_by; new.created_at := old.created_at; end if;
  select * into cc from public.college_coaches where id = new.created_by;
  if found then
    new.club_id := null;
    new.host := trim(cc.school || case when coalesce(cc.program, '') <> '' then ' · ' || cc.program else '' end);
  else
    select * into ps from public.pro_scouts where id = new.created_by;
    if found then
      new.club_id := null;
      new.host := trim(coalesce(ps.org, ''));
    else
      new.club_id := (select club_id from public.members where id = new.created_by and role in ('admin','coach'));
      new.host := coalesce((select name from public.clubs where id = new.club_id), '');
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;

-- 2. kinds
alter table public.opportunities drop constraint if exists opportunities_kind_check;
alter table public.opportunities add constraint opportunities_kind_check
  check (kind in ('tryout','combine','showcase','id_camp','camp','tournament','event','other'));

-- 3. messaging a public profile
create or replace function public.profile_is_public(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(player_age(pid), 0) >= 16 and exists (
    select 1 from player_profiles where player_id = pid and visibility = 'public'
      and coalesce(recruit->>'created', '') = 'true')
$$;
revoke execute on function public.profile_is_public(uuid) from anon;

create or replace function public.send_interest(pid uuid, p_message text) returns uuid
language plpgsql security definer set search_path = public as $$
declare sec text := my_section(); cc college_coaches; ps pro_scouts; iid uuid;
  v_name text; v_title text; v_email text; v_org text; v_program text := ''; v_division text := '';
begin
  if sec is null then raise exception 'Only college coaches, approved pro scouts and club coaches can do this.'; end if;
  if not (is_listed(pid, sec) or profile_is_public(pid)) then raise exception 'This player''s family isn''t sharing their profile with coaches right now.'; end if;
  if sec = 'youth' and (select club_id from players where id = pid) is not distinct from my_club() then
    raise exception 'This player is already at your club.'; end if;
  if char_length(trim(coalesce(p_message, ''))) = 0 then raise exception 'Please write a short message.'; end if;
  if exists (select 1 from recruit_interest where coach_id = auth.uid() and player_id = pid and created_at > now() - interval '7 days') then
    raise exception 'You already sent this family a message this week.'; end if;
  if sec = 'college' then
    select * into cc from college_coaches where id = auth.uid();
    v_name := cc.name; v_title := cc.title; v_email := cc.email; v_org := cc.school; v_program := cc.program; v_division := cc.division;
  elsif sec = 'pro' then
    select * into ps from pro_scouts where id = auth.uid();
    v_name := ps.name; v_title := ps.title; v_email := ps.email; v_org := ps.org; v_program := ps.org_type; v_division := ps.region;
  else
    select m.name, case when m.role = 'admin' then 'Club admin' else 'Coach' end, c.name into v_name, v_title, v_org
      from members m join clubs c on c.id = m.club_id where m.id = auth.uid();
    select coalesce(email, '') into v_email from auth.users where id = auth.uid();
  end if;
  insert into recruit_interest (player_id, coach_id, coach_name, coach_title, coach_email, school, program, division, player_name, message, section)
  values (pid, auth.uid(), coalesce(v_name, ''), coalesce(v_title, ''), coalesce(v_email, ''), coalesce(v_org, ''), coalesce(v_program, ''), coalesce(v_division, ''),
          (select name from players where id = pid), left(trim(p_message), 1500), sec)
  returning id into iid;
  update college_shortlist set status = case when status = 'watching' then 'contacted' else status end, updated_at = now()
    where coach_id = auth.uid() and player_id = pid;
  return iid;
end $$;
revoke execute on function public.send_interest(uuid, text) from anon;

-- Done. You should see "Success. No rows returned".
