-- Rollback for 0015_challenges.sql.
drop function if exists public.my_challenges();
drop function if exists public.challenge_remove(uuid);
drop function if exists public.challenge_respond(uuid, boolean);
drop function if exists public.challenge_send(uuid, text, integer);
drop function if exists public.gain(uuid, text, date, date);
drop table if exists public.challenges;
