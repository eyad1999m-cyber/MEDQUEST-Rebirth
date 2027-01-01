-- Rollback for 0014_activity.sql.
drop function if exists public.friends_feed();
drop trigger if exists leaderboard_award_activity on public.leaderboard_awards;
drop function if exists public.activity_from_award();
drop trigger if exists player_daily_activity on public.player_daily;
drop function if exists public.activity_from_stats();
drop function if exists public.crossed(integer, integer, integer[]);
drop table if exists public.activity;
