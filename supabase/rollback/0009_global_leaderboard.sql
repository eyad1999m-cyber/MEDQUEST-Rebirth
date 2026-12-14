-- Reverts supabase/migrations/0009_global_leaderboard.sql.
drop function if exists public.global_leaderboard(text, text);
alter table public.profiles drop column if exists show_ranking;
