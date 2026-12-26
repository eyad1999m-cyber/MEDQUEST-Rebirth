-- Checks for 0036_fewer_requests.sql. Runs in one transaction and rolls back.
begin;
insert into auth.users (id) select ('00000000-0000-0000-0000-0000000000f' || n)::uuid from generate_series(1, 3) n;
update public.profiles set full_name = 'F ' || right(id::text, 2), gender = 'male', academic_year = 1, last_active = null where id::text like '%0000000000f_';
insert into public.friendships (requester, addressee, accepted_at) values
  ('00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-0000000000f1', now()),
  ('00000000-0000-0000-0000-0000000000f3', '00000000-0000-0000-0000-0000000000f1', null);
create temp table code (c integer);
grant all on code to authenticated;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f2","role":"authenticated"}';
do $$ begin
  assert (public.room_state() ->> 'room') is null and public.room_state() -> 'people' #>> '{}' = '[]', 'no room yet';
  assert json_array_length(public.room_state() -> 'timers') > 0, 'timers answer without a room, as my_timers does';
  insert into code select public.room_create('Fewer', true);
  assert public.room_invite('00000000-0000-0000-0000-0000000000f1') = 'sent', 'invited';
  perform public.challenge_send('00000000-0000-0000-0000-0000000000f1', 'xp', 3);
  assert (select count(*) from public.room_beat('focus', null, 'Reading')) = 0, 'no prize';
  assert public.room_state() -> 'room' ->> 'name' = 'Fewer', 'room';
  assert public.room_state() -> 'people' -> 0 ->> 'activity' = 'Reading', 'the beat reached the seat';
end $$;
reset role;
insert into public.room_prizes (user_id, kind, started) values ('00000000-0000-0000-0000-0000000000f2', 'ice', now());
set local role authenticated;
do $$ begin
  assert (select array_agg(k) from public.room_beat('focus', null, 'Reading') k) = array['ice'], 'prize given';
  assert (select count(*) from public.room_beat('focus', null, 'Reading')) = 0, 'only once';
end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';
do $$ declare p json := public.pulse(); begin
  assert (p ->> 'requests')::int = 1, 'one waiting request, the accepted friend is not counted';
  assert p -> 'rooms' -> 0 ->> 'room_name' = 'Fewer', 'room invite';
  assert p -> 'duels' -> 0 ->> 'state' = 'incoming', 'challenge';
  assert json_array_length(p -> 'teams') = 0 and json_array_length(p -> 'decks') = 0, 'empty lists are [], not null';
end $$;
reset role;
do $$ begin
  assert (select last_active is not null from public.profiles where id = '00000000-0000-0000-0000-0000000000f1'), 'marked active';
  assert (select last_active is null from public.profiles where id = '00000000-0000-0000-0000-0000000000f3'), 'nobody else is';
  assert not has_function_privilege('anon', 'public.pulse()', 'execute') and not has_function_privilege('anon', 'public.room_state()', 'execute')
    and not has_function_privilege('anon', 'public.room_beat(text, text[], text)', 'execute'), 'signed-in students only';
end $$;
select 'fewer requests checks passed' as result;
rollback;
