-- Reverts supabase/migrations/0004_friends.sql. Deletes every friendship.
drop function if exists public.friends(), public.friend_remove(uuid), public.friend_accept(uuid), public.friend_request(bigint);
drop table if exists public.friendships;
