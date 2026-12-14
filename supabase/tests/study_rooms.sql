-- Checks for 0016_study_rooms.sql. Runs in one transaction and rolls back.
begin;
insert into auth.users (id) select ('00000000-0000-0000-0000-0000000000b' || n)::uuid from generate_series(1, 6) n;
update public.profiles set full_name = 'R ' || right(id::text, 2), gender = 'male', academic_year = 1 where id::text like '%0000000000b_';
-- b1 is friends with b2..b5; b6 is nobody's friend.
insert into public.friendships (requester, addressee, accepted_at)
  select '00000000-0000-0000-0000-0000000000b1', ('00000000-0000-0000-0000-0000000000b' || n)::uuid, now() from generate_series(2, 5) n;
insert into public.player_daily (user_id, day, level, study_minutes) values
  ('00000000-0000-0000-0000-0000000000b2', current_date - 1, 9, 100), ('00000000-0000-0000-0000-0000000000b2', current_date, 9, 142);
create temp table code (c integer);
grant all on code to authenticated;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
do $$ begin
  insert into code select public.room_create('Night owls', true);
  assert (select i_am_host and rounds = 4 and timer_start is null from public.my_room()), 'host of new room';
  assert public.room_invite('00000000-0000-0000-0000-0000000000b6') = 'not_friend', 'invite friends only';
  assert public.room_invite('00000000-0000-0000-0000-0000000000b2') = 'sent', 'invite sent';
  perform public.room_timer('start');
  begin perform * from public.study_rooms; assert false, 'tables closed';
  exception when insufficient_privilege then null; end;
end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b6","role":"authenticated"}';
do $$ begin
  assert public.room_join((select c from code)) = 'friends_only', 'stranger kept out';
  assert public.room_join(1) = 'not_found', 'bad code';
  assert not exists (select 1 from public.my_room()), 'not in a room';
end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}';
do $$ begin
  assert (select invited_by = 'R b1' and players = 1 from public.my_room_invites()), 'invite in bell';
  assert public.room_join((select c from code)) = 'joined', 'joined by invite';
  assert not exists (select 1 from public.my_room_invites()), 'invite used up';
  assert (select timer_start is not null and not i_am_host from public.my_room()), 'sees shared timer';
  begin perform public.room_timer('pause'); assert false, 'only host controls timer';
  exception when raise_exception then null; end;
  perform public.room_heartbeat('break', array['laptop-premium', 'lamp-basic']);
  begin perform public.room_heartbeat('focus', array['gold-throne']); assert false, 'unknown item refused';
  exception when check_violation then null; end;
  begin perform public.room_theme('cafe'); assert false, 'only host picks theme';
  exception when raise_exception then null; end;
end $$;
-- b3 and b4 fill the room (friends of the host), b5 finds it full.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b3","role":"authenticated"}';
do $$ begin assert public.room_join((select c from code)) = 'joined', 'b3'; end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b4","role":"authenticated"}';
do $$ begin assert public.room_join((select c from code)) = 'joined', 'b4'; end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b5","role":"authenticated"}';
do $$ begin assert public.room_join((select c from code)) = 'full', 'max 4 players'; end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
do $$ declare p record; begin
  assert (select count(*) from public.room_people()) = 4, 'four people';
  select * into p from public.room_people() where full_name = 'R b2';
  assert p.status = 'break' and p.level = 9 and p.today_minutes = 42 and p.items = array['laptop-premium', 'lamp-basic'], 'b2 chip, level, today, items';
  perform public.room_theme('rooftop');
  assert (select theme from public.my_room()) = 'rooftop', 'host changed theme';
  assert (select host from public.room_people() limit 1), 'host first';
  perform public.room_timer('pause');
  assert (select timer_paused is not null from public.my_room()), 'paused';
  perform public.room_timer('resume');
  assert (select timer_paused is null from public.my_room()), 'resumed';
end $$;
reset role;
-- A seat whose owner vanished (b4 closed the tab 3 minutes ago) is freed for b5.
update public.room_members set last_seen = now() - interval '3 minutes' where user_id = '00000000-0000-0000-0000-0000000000b4';
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b5","role":"authenticated"}';
do $$ begin assert public.room_join((select c from code)) = 'joined', 'stale seat freed'; end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
do $$ begin perform public.room_leave(); end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}';
do $$ begin
  assert (select i_am_host from public.my_room()), 'oldest member became host';
  assert (select count(*) from public.room_people()) = 3, 'b2 b3 b5';
end $$;
-- Everyone leaves: the room is gone.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b3","role":"authenticated"}';
do $$ begin perform public.room_leave(); end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b5","role":"authenticated"}';
do $$ begin perform public.room_leave(); end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}';
do $$ begin perform public.room_leave(); assert public.room_join((select c from code)) = 'not_found', 'empty room deleted'; end $$;
reset role;
select 'study room checks passed' as result;
rollback;
