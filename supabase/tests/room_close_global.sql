-- Checks for 0039_room_close_global.sql. Runs in one transaction and rolls back.
begin;
insert into auth.users (id) select ('00000000-0000-0000-0000-0000000000e' || n)::uuid from generate_series(1, 4) n;
update public.profiles set full_name = 'E' || right(id::text, 1), gender = 'male', academic_year = 1 where id::text like '%0000000000e_';
create temp table code (c integer);
grant all on code to authenticated;
set local role authenticated;
-- e1 hosts a room and lists it for everyone; e2 (not a friend) finds it and joins.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}';
do $$ begin
  insert into code select public.room_create('Global', true);
  assert (select friends_only and not is_public from public.my_room()), 'starts friends only';
  perform public.room_public(true);
  assert (select is_public and not friends_only from public.my_room()), 'listed and open';
end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e2","role":"authenticated"}';
do $$ begin
  assert (select count(*) from public.open_rooms()) = 1, 'listed room shows';
  assert public.room_join((select c from code)) = 'joined', 'a stranger can join a global room';
end $$;
-- Not listed once the host takes it off, and a friends-only room is refused again.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}';
do $$ begin perform public.room_public(false); end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e3","role":"authenticated"}';
do $$ begin
  assert (select count(*) from public.open_rooms()) = 0, 'unlisted room hidden';
  assert public.room_join((select c from code)) = 'friends_only', 'friends only again';
end $$;
-- Back on the list; a full room drops off it.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}';
do $$ begin perform public.room_public(true); end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e3","role":"authenticated"}';
do $$ begin assert public.room_join((select c from code)) = 'joined', 'e3 joins'; end $$;
reset role;
insert into public.room_members (room_id, user_id) select room_id, '00000000-0000-0000-0000-0000000000e4' from public.room_members limit 1;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e2","role":"authenticated"}';
do $$ begin assert (select count(*) from public.open_rooms()) = 0, 'full room not listed'; end $$;
-- A member leaving frees the seat but the room stays; the host leaving closes it for everyone.
do $$ begin
  perform public.room_leave();
  assert (select count(*) from public.open_rooms()) = 1, 'seat freed, room listed again';
end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}';
do $$ begin perform public.room_leave(); end $$;
reset role;
do $$ begin assert (select count(*) from public.study_rooms) = 0 and (select count(*) from public.room_members) = 0, 'host leaving closes the room'; end $$;
-- A host who went quiet for 3 minutes closes the room for the others when anyone looks.
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}';
do $$ begin
  delete from code; insert into code select public.room_create('Quiet', false);
end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e2","role":"authenticated"}';
do $$ begin assert public.room_join((select c from code)) = 'joined', 'e2 joins the quiet room'; end $$;
reset role;
update public.room_members set last_seen = now() - interval '3 minutes' where user_id = '00000000-0000-0000-0000-0000000000e1';
set local role authenticated;
do $$ begin
  perform public.room_heartbeat('focus');
  assert not exists (select 1 from public.my_room()), 'room closed when the host went quiet';
end $$;
reset role;
do $$ begin assert (select count(*) from public.study_rooms) = 0, 'no rooms left'; end $$;
select 'room close and global checks passed' as result;
rollback;
