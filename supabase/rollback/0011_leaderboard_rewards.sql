-- Rollback for 0011_leaderboard_rewards.sql.
drop function if exists public.student_titles(uuid[]);
drop function if exists public.claim_leaderboard_awards();
drop function if exists public.period_ranks(date, date);
drop table if exists public.leaderboard_awards;
drop table if exists public.leaderboard_prizes;
