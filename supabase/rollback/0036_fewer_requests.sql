-- Rollback for 0036. Put the older app back online first: the newer one calls these functions.
drop function if exists public.pulse(), public.room_state(), public.room_beat(text, text[], text);
