-- NextPass update 056: college ID camps and showcases found online always go under College
-- Paste into Supabase -> SQL Editor -> New query -> Run. Safe to run more than once.
create or replace function public.web_opportunities_fix() returns trigger
language plpgsql set search_path = public as $$
begin
  -- a college ID camp or college showcase belongs under College, whichever search found it
  if new.title ~* 'college' and (new.title ~* '\mID\M' or new.title ~* 'showcase' or new.kind in ('id_camp','showcase')) then
    new.section := 'college';
    if new.kind = 'tryout' then new.kind := 'id_camp'; end if;
  end if;
  return new;
end $$;
drop trigger if exists web_opportunities_fix on public.web_opportunities;
create trigger web_opportunities_fix before insert or update on public.web_opportunities
  for each row execute function public.web_opportunities_fix();
update public.web_opportunities set section = section;
