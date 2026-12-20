-- Checks for 0017_room_activity.sql. Runs in one transaction and rolls back.
begin;
insert into auth.users (id) select ('00000000-0000-0000-0000-0000000000c' || n)::uuid from generate_series(1, 2) n;
update public.profiles set full_name = 'A ' || right(id::text, 2), gender = 'male', academic_year = 1 where id::text like '%0000000000c_';
insert into public.friendships (requester, addressee, accepted_at) values ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000c2', now());
create temp table code (c integer);
grant all on code to authenticated;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
do $$ begin insert into code select public.room_create('Act', true); end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c2","role":"authenticated"}';
do $$ begin
  assert public.room_join((select c from code)) = 'joined', 'joined';
  perform public.room_heartbeat('focus', null, 'Solving questions');
  assert (select activity from public.room_people() where me) = 'Solving questions', 'activity saved and returned';
  perform public.room_heartbeat('focus', null, repeat('x', 200));
  assert (select length(activity) from public.room_people() where me) = 60, 'long text cut to 60';
  perform public.room_heartbeat('focus', null, '   ');
  assert (select activity is null from public.room_people() where me), 'blank clears it';
  perform public.room_heartbeat('focus', null, 'Reading');
  perform public.room_heartbeat('break', null);
  assert (select activity = 'Reading' and status = 'break' from public.room_people() where me), 'old two-argument heartbeat still works and keeps the activity';
end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
do $$ begin assert (select activity from public.room_people() where not me) = 'Reading', 'the host sees it'; end $$;
reset role;
select 'room activity checks passed' as result;
rollback;
