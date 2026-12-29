-- Rollback for 0012_teams.sql.
drop function if exists public.team_leaderboard(uuid, text);
drop function if exists public.my_teams();
drop function if exists public.team_leave(uuid);
drop function if exists public.team_respond(uuid, boolean);
drop function if exists public.team_invite(uuid, uuid);
drop function if exists public.team_create(text);
drop function if exists public.is_team_member(uuid);
drop table if exists public.team_members;
drop table if exists public.teams;
