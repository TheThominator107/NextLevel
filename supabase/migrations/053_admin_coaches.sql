-- NextPass update 053: a club admin who doesn't coach (a club director)
-- coaches_teams: false for an admin who runs the club but doesn't coach a team. The site then doesn't
-- make them coach of the teams they add, and shows them a club-director Home and Getting started.
-- They can change it in Settings, and still coach any team they want from its team page.
alter table public.members add column if not exists coaches_teams boolean not null default true;
