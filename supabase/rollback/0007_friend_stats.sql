-- Reverts supabase/migrations/0007_friend_stats.sql.
drop function if exists public.friend_stats();
