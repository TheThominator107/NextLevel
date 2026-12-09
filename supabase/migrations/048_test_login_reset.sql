-- 048: the coach test login starts fresh at every sign-in.
-- reset_on_login     which logins get a fresh club, and which club (NextPass Test Club for testlogin@nextpass.com)
-- test_club_reset    empties that club and fills it again: a U12 Boys team of 14 players, two months of
--                    reviews, home drills, two coach references, training sessions and team chat
-- auth.sessions      every new sign-in makes a session row; the trigger resets the club right then, before the
--                    site loads anything. A failed reset never blocks the sign-in.
-- Nothing else is restricted: the login works exactly like a real club admin.
-- Players that a parent account added to the club (they have a family link) are taken off the team, never deleted.

create table if not exists public.reset_on_login (
  user_id uuid primary key references auth.users(id) on delete cascade,
  club_id uuid not null references public.clubs(id) on delete cascade,
  last_reset timestamptz
);
alter table public.reset_on_login enable row level security;   -- no policies: only the database itself reads it

-- notifications skip the events a reset creates
create or replace function public.push_enqueue()
returns trigger language plpgsql security definer set search_path = public as $$
declare k text := tg_table_name; e text := 'new'; who uuid; j jsonb := to_jsonb(new);
begin
  if coalesce(current_setting('np.seeding', true), '') = '1' then return new; end if;
  if tg_op = 'UPDATE' then
    e := j->>'status';
    if e is not distinct from (to_jsonb(old)->>'status') then return new; end if;
    if k = 'opportunity_applications' and e not in ('accepted','declined') then return new; end if;
    if k = 'join_requests' and e not in ('approved','declined') then return new; end if;
    if k = 'meetings' and e not in ('scheduled','cancelled') then return new; end if;
  end if;
  who := (case k
    when 'messages' then j->>'author_id'
    when 'private_messages' then j->>'author_id'
    when 'network_messages' then j->>'sender'
    when 'meetings' then case when tg_op = 'INSERT' then j->>'created_by' else coalesce(j->>'updated_by', auth.uid()::text) end
    when 'opportunity_applications' then case when tg_op = 'INSERT' then j->>'applied_by' else j->>'decided_by' end
    when 'recruit_interest' then j->>'coach_id'
    when 'reviews' then j->>'coach_id'
    when 'join_requests' then case when tg_op = 'INSERT' then j->>'requested_by' else auth.uid()::text end
    else auth.uid()::text end)::uuid;
  begin
    insert into push_queue (kind, rid, ev, actor) values (k, (j->>'id')::uuid, e, who);
    perform net.http_post(
      url := 'https://acooqawdftsqbdrxgepc.supabase.co/functions/v1/send-push',
      body := '{}'::jsonb,
      headers := '{"Content-Type":"application/json"}'::jsonb,
      timeout_milliseconds := 5000);
  exception when others then
    raise warning 'push_enqueue: %', sqlerrm;
  end;
  return new;
end $$;
revoke all on function public.push_enqueue() from public, anon, authenticated;

create or replace function public.test_club_reset(p_user uuid)
returns text language plpgsql security definer set search_path = public as $$
declare cid uuid; tid uuid := gen_random_uuid(); pr record; pid uuid; k text; base int; v int; r1 jsonb; r2 jsonb; n int := 0;
  field_keys text[] := array['first_touch','passing','shooting','dribbling','weak_foot','skill_moves','physicality','sprint_speed',
    'handling_speed','separation_speed','stamina','positional_awareness','vision','decision_making','defending',
    'tactical_understanding','communication','attitude','coachability'];
  gk_keys text[] := array['gk_shot_stopping','gk_diving','gk_positioning','gk_ball_handling','gk_distribution','gk_decision_making','gk_communication'];
begin
  select club_id into cid from reset_on_login where user_id = p_user;
  if cid is null then return 'not a reset login'; end if;
  perform set_config('np.seeding', '1', true);

  -- empty the club
  delete from messages where club_id = cid;
  delete from private_messages where club_id = cid;
  delete from meetings where club_id = cid;
  delete from comments where club_id = cid;
  delete from reviews where club_id = cid;
  delete from assignments where club_id = cid;
  delete from join_requests where club_id = cid;
  delete from opportunities where club_id = cid;
  delete from team_sessions where club_id = cid;
  delete from team_tactics where club_id = cid;
  delete from team_instructions where club_id = cid;
  delete from team_highlights where team_id in (select id from teams where club_id = cid);
  delete from drills where club_id = cid;
  delete from home_sessions where player_id in (select p.id from players p where p.club_id = cid
                                                and not exists (select 1 from family_links f where f.player_id = p.id));
  -- a parent's player leaves the club but keeps everything else; players made here are removed
  update players set club_id = null, team_id = null
   where club_id = cid and exists (select 1 from family_links f where f.player_id = players.id);
  delete from players where club_id = cid;
  delete from team_coaches where team_id in (select id from teams where club_id = cid);
  delete from teams where club_id = cid;

  update clubs set name = 'NextPass Test Club', status = 'approved', billing_status = 'comped', color_primary = null, color_secondary = null
   where id = cid;
  update members set name = 'Test Coach', role = 'admin', club_id = cid where id = p_user;

  insert into teams (id, club_id, name, age_group) values (tid, cid, 'U12 Boys', 'U12');
  insert into team_coaches (team_id, member_id) values (tid, p_user);

  for pr in select * from (values
    ('Mateo Alvarez','Forward','2014-03-14',array['Finishing','Speed'],array['Weak foot','Decision making'],'shooting','weak_foot','b-laces','Laces strike at a wall target','b-change-pace','Change of pace and direction',
     'Sharp in front of goal. Works hard to press from the front.','Finishing has stayed sharp and his left foot is coming along. Next: pick the pass when two defenders close him down.'),
    ('Liam Carter','Midfielder','2014-07-02',array['Passing range','Scanning'],array['1v1 defending','Finishing'],'defending','shooting','b-wall-pass','Two-touch wall passes','b-scan','Shoulder checks',
     'Calm on the ball and sees passes early. Needs to win the ball back faster.','Now our best organiser in midfield. Tackling is improving; arrive in the box more often.'),
    ('Noah Okafor','Defender','2014-01-20',array['Positioning','Communication'],array['Confidence on the ball','Passing range'],'passing','first_touch','b-first-touch','Open-body first touch','b-driven-pass','Driven passes at a wall target',
     'Reads danger early and talks the back line through it. Can be rushed on the ball.','Much more composed building out from the back. Keep driving passes into midfield.'),
    ('Ethan Nguyen','Midfielder','2014-09-11',array['Work rate','First touch'],array['Weak foot','Shielding'],'weak_foot','physicality','b-receive-turn','Receive and turn off the wall','b-juggle','Juggling ladder',
     'Covers every blade of grass and has a clean first touch. Gets pushed off the ball.','Using his body better to protect the ball. Weak foot is the next big step.'),
    ('Lucas Moreau','Goalkeeper','2014-05-28',array['Communication','Composure'],array['Positioning','Decision making'],'gk_positioning','gk_decision_making','g-shuffle','Shuffle and set','g-reaction','Reaction saves off the wall',
     'Brave and loud in goal. Sometimes caught too far off his line.','Positioning is much better and he''s set before shots. Work on when to come for crosses.'),
    ('Owen Patel','Defender','2014-11-03',array['Speed','1v1 defending'],array['Crossing','Decision making'],'passing','decision_making','b-jockey','Jockey footwork','b-cushion','Throw, cushion and control',
     'Quick across the ground and hard to beat one on one. Final ball needs work.','Getting forward with purpose now. Keep choosing the simple pass under pressure.'),
    ('Caleb Johnson','Forward','2014-02-17',array['Confidence on the ball','1v1 attacking'],array['Work rate','Heading'],'stamina','physicality','b-skill-moves','Skill move ladder','b-dribble-intervals','Dribble intervals',
     'Loves to take players on and often beats them. Fades late in games.','Still our most dangerous dribbler and lasting longer in games. Keep tracking back.'),
    ('Jayden Brooks','Midfielder','2014-08-08',array['Leadership','Decision making'],array['Finishing','Speed'],'shooting','sprint_speed','b-one-two','One-two off the wall and go','b-accel-decel','Acceleration and deceleration',
     'A natural captain who makes good choices. Needs a quicker first step.','Leads by example every session. Shooting more often and from better spots.'),
    ('Samuel Kim','Defender','2014-04-09',array['Heading','Positioning'],array['Speed','First touch'],'sprint_speed','first_touch','b-first-touch','Open-body first touch','b-accel-decel','Acceleration and deceleration',
     'Strong in the air and well positioned. A heavy first touch under pressure.','First touch is cleaner and he''s winning more races. Keep working on the turn.'),
    ('Daniel Rossi','Midfielder','2014-10-21',array['Crossing','Work rate'],array['Shielding','Weak foot'],'physicality','weak_foot','b-driven-pass','Driven passes at a wall target','b-wall-pass','Two-touch wall passes',
     'Delivers great balls from wide. Needs to hold the ball up under pressure.','Crossing is a real weapon now. Use your body to protect the ball before you play.'),
    ('Isaac Mensah','Forward','2014-06-30',array['Speed','Finishing'],array['Communication','Positioning'],'communication','positional_awareness','b-change-pace','Change of pace and direction','b-laces','Laces strike at a wall target',
     'Electric pace in behind. Drifts out of position when we lose the ball.','Timing his runs better and talking more. Stay central when we defend.')
  ) as t(name, pos, born, strengths, improve, imp1, imp2, d1, d1t, d2, d2t, s1, s2) loop
    pid := gen_random_uuid(); n := n + 1;
    insert into players (id, club_id, team_id, name, position, birth_year, birth_date, invite_code)
    values (pid, cid, tid, pr.name, pr.pos, extract(year from pr.born::date)::int, pr.born::date, gen_code(8));
    r1 := '{}'::jsonb; r2 := '{}'::jsonb;
    foreach k in array (case when pr.pos = 'Goalkeeper' then gk_keys else field_keys end) loop
      base := 2 + abs(hashtext(pr.name || k)) % 3;
      if k in (pr.imp1, pr.imp2) then base := least(base, 2); end if;
      r1 := r1 || jsonb_build_object(k, base);
      v := case when k in (pr.imp1, pr.imp2) then base + 1 when abs(hashtext(k || pr.name)) % 4 = 0 then least(5, base + 1) else base end;
      r2 := r2 || jsonb_build_object(k, least(5, v));
    end loop;
    insert into reviews (club_id, player_id, coach_id, coach_name, date, ratings, strengths, improve, note, summary, baseline, created_at)
    values (cid, pid, p_user, 'Test Coach', current_date - 63, r1, pr.strengths, pr.improve, '', pr.s1, 'age', now() - interval '63 days'),
           (cid, pid, p_user, 'Test Coach', current_date - 12, r2, pr.strengths, pr.improve,
            'Great month. Keep doing your home drills three times a week and bring the same energy to every session.', pr.s2, 'age', now() - interval '12 days');
    insert into assignments (club_id, player_id, drill_id, drill_title, per_week, note, assigned_by, done)
    values (cid, pid, pr.d1, pr.d1t, 3, 'Three times a week, 10 minutes.', p_user, array[current_date - 2, current_date - 4]),
           (cid, pid, pr.d2, pr.d2t, 2, '', p_user, array[current_date - 3]);
  end loop;

  for pr in select * from (values ('Henry Walsh','Defender','2014-12-05'), ('Leo Fischer','Midfielder','2015-01-19'), ('Adrian Silva','Forward','2014-09-27')) as t(name, pos, born) loop
    insert into players (club_id, team_id, name, position, birth_year, birth_date, invite_code)
    values (cid, tid, pr.name, pr.pos, extract(year from pr.born::date)::int, pr.born::date, gen_code(8));
  end loop;

  insert into comments (club_id, player_id, kind, text, author_id, author_name, author_title, date)
  select cid, id, 'reference', 'Liam is one of the most coachable players I''ve worked with. He reads the game early, keeps the ball moving and has become a real voice in our midfield.', p_user, 'Test Coach', 'Head Coach', current_date - 10
  from players where club_id = cid and name = 'Liam Carter';
  insert into comments (club_id, player_id, kind, text, author_id, author_name, author_title, date)
  select cid, id, 'reference', 'Noah organises our back line like a senior player. Reliable, brave and always learning.', p_user, 'Test Coach', 'Head Coach', current_date - 9
  from players where club_id = cid and name = 'Noah Okafor';

  insert into team_sessions (club_id, team_id, title, session_date, start_time, minutes, location, focus, blocks, notes, created_by, on_calendar) values
    (cid, tid, 'Possession and switching play', current_date - 5, '17:30', 75, 'Field 2', array['passing','vision'],
     '[{"drillId":"t-dynamic-warmup","minutes":10,"notes":""},{"drillId":"t-rondo-4v1","minutes":15,"notes":""},{"drillId":"t-7v3-switch","minutes":20,"notes":""},{"drillId":"t-4v4-2-goals","minutes":25,"notes":""},{"drillId":"t-cooldown","minutes":5,"notes":""}]'::jsonb,
     'Bring water, shin guards and a ball.', p_user, true),
    (cid, tid, '1v1 attacking and finishing', current_date + 2, '17:30', 75, 'Field 2', array['dribbling','shooting'],
     '[{"drillId":"t-dynamic-warmup","minutes":10,"notes":""},{"drillId":"t-1v1-attack","minutes":15,"notes":""},{"drillId":"t-2v1-goal","minutes":20,"notes":""},{"drillId":"t-3v2-waves","minutes":25,"notes":""},{"drillId":"t-cooldown","minutes":5,"notes":""}]'::jsonb,
     'Arrive 10 minutes early.', p_user, true),
    (cid, tid, 'Pressing as a team', current_date + 9, '17:30', 75, 'Field 2', array['defending','communication'],
     '[{"drillId":"t-dynamic-warmup","minutes":10,"notes":""},{"drillId":"t-3v1-press","minutes":15,"notes":""},{"drillId":"t-counterpress","minutes":20,"notes":""},{"drillId":"t-4v4-shape","minutes":25,"notes":""},{"drillId":"t-cooldown","minutes":5,"notes":""}]'::jsonb,
     '', p_user, true);

  insert into messages (club_id, team_id, author_id, author_name, role, text, announce, created_at) values
    (cid, tid, p_user, 'Test Coach', 'admin', 'Welcome to the U12 Boys team chat! Schedules, changes and reminders all go here.', true, now() - interval '20 days'),
    (cid, tid, p_user, 'Test Coach', 'admin', 'Great effort on Saturday. New reviews are up, so check your player''s page for feedback and home drills.', false, now() - interval '11 days'),
    (cid, tid, p_user, 'Test Coach', 'admin', 'Reminder: training this week is on Field 2. Bring water and shin guards.', false, now() - interval '3 days');

  update reset_on_login set last_reset = now() where user_id = p_user;
  perform set_config('np.seeding', '', true);
  return 'reset: ' || n || ' reviewed players, 3 without reviews';
end $$;
revoke all on function public.test_club_reset(uuid) from public, anon, authenticated;

-- every new sign-in starts fresh; a reset that fails must never block the sign-in
create or replace function public.reset_on_signin() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.reset_on_login where user_id = new.user_id) then
    begin
      perform public.test_club_reset(new.user_id);
    exception when others then
      raise warning 'test club reset failed: %', sqlerrm;
    end;
  end if;
  return new;
end $$;
revoke all on function public.reset_on_signin() from public, anon, authenticated;
drop trigger if exists reset_on_signin on auth.sessions;
create trigger reset_on_signin after insert on auth.sessions for each row execute function public.reset_on_signin();

-- the coach test login (testlogin@nextpass.com) and its club
insert into public.reset_on_login (user_id, club_id)
select u.id, c.id from auth.users u join public.clubs c on c.created_by = u.id
 where lower(u.email) = 'testlogin@nextpass.com' and c.name = 'NextPass Test Club'
on conflict (user_id) do update set club_id = excluded.club_id;
