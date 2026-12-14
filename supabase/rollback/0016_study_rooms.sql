-- Rollback for 0016_study_rooms.sql.
drop function if exists public.room_people();
drop function if exists public.my_room();
drop function if exists public.room_timer(text, integer, integer, integer);
drop function if exists public.room_theme(text);
drop function if exists public.room_heartbeat(text, text[]);
drop function if exists public.room_decline(integer);
drop function if exists public.my_room_invites();
drop function if exists public.room_invite(uuid);
drop function if exists public.room_join(integer);
drop function if exists public.room_create(text, boolean);
drop function if exists public.room_sweep(uuid);
drop function if exists public.room_leave();
drop function if exists public.are_friends(uuid, uuid);
drop table if exists public.room_invites;
drop table if exists public.room_members;
drop table if exists public.study_rooms;
