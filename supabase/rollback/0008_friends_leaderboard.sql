-- Reverts supabase/migrations/0008_friends_leaderboard.sql.
drop function if exists public.friends_leaderboard(text);
