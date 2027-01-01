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
-- The host used to pass on when leaving; now the room closes (0039, see room_close_global.sql). Here b2 is made host by hand.
reset role;
update public.study_rooms set host = '00000000-0000-0000-0000-0000000000b2';
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
do $$ begin perform public.room_leave(); end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}';
do $$ begin
  assert (select i_am_host from public.my_room()), 'b2 is host';
  assert (select count(*) from public.room_people()) = 3, 'b2 b3 b5';
end $$;
-- Special timers: b2 (host, 3 students) owns a tree, a candle and a fireplace.
reset role;
insert into public.timer_inventory (user_id, kind, qty) values
  ('00000000-0000-0000-0000-0000000000b2', 'tree', 1), ('00000000-0000-0000-0000-0000000000b2', 'candle', 1), ('00000000-0000-0000-0000-0000000000b2', 'fireplace', 1);
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}';
do $$ begin
  begin perform public.room_timer('start', 60, null, null, 'tree'); assert false, 'tree needs 4 students';
  exception when raise_exception then assert sqlerrm = 'not enough students', sqlerrm; end;
  perform public.room_timer('start', null, null, null, 'candle');
  assert (select timer_kind = 'candle' and focus_minutes = 90 and rounds = 1 from public.my_room()), 'candle is one 90 minute session';
  assert (select qty from public.my_timers() where kind = 'candle') is null, 'candle spent';
  perform public.room_timer('stop');
  assert (select saved = 0 and expires > now() + interval '170 minutes' from public.my_timers() where kind = 'candle'), 'stopped candle is kept for twice its time';
  perform public.room_timer('start', null, null, null, 'candle');
  assert (select timer_kind = 'candle' and timer_expires is not null from public.my_room()), 'candle continued, not respent';
  perform public.room_timer('stop');
end $$;
reset role;
update public.timer_progress set expires = now() - interval '1 minute' where kind = 'candle';
set local role authenticated;
do $$ begin
  assert not exists (select 1 from public.my_timers() where kind = 'candle'), 'expired candle vanished';
  begin perform public.room_timer('start', null, null, null, 'candle'); assert false, 'no second candle';
  exception when raise_exception then assert sqlerrm = 'no such timer', sqlerrm; end;
  perform public.room_timer('start', 60, null, null, 'fireplace');
  assert (select timer_kind = 'fireplace' and focus_minutes = 60 from public.my_room()), 'fireplace session 1';
end $$;
reset role;
-- Pretend the first fireplace session ran its 60 minutes.
update public.study_rooms set timer_start = now() - interval '61 minutes' where timer_kind = 'fireplace';
set local role authenticated;
do $$ begin
  perform public.room_timer('start', 90, null, null, 'fireplace');
  assert (select timer_done = 60 and focus_minutes = 90 from public.my_room()), 'banked 60, next session fits the 120 left';
  assert not exists (select 1 from public.my_timers() where kind = 'fireplace'), 'fireplace spent once, not per session';
end $$;
reset role;
update public.study_rooms set timer_start = now() - interval '30 minutes' where timer_kind = 'fireplace';
set local role authenticated;
do $$ begin
  perform public.room_timer('stop');
  assert (select saved from public.my_timers() where kind = 'fireplace') = 90, 'stopped fireplace keeps 60 + 30 minutes';
  assert (select timer_kind is null from public.my_room()), 'room timer cleared';
  perform public.room_timer('start', 30, null, null, 'fireplace');
  assert (select timer_kind = 'fireplace' and timer_done = 90 from public.my_room()), 'continued from saved progress';
  assert not exists (select 1 from public.my_timers() where kind = 'fireplace'), 'saved progress used up';
  perform public.room_timer('stop');
  perform public.room_timer('start', 30, null, null, 'fireplace');
  perform public.room_timer('stop');
end $$;
reset role;
update public.study_rooms set timer_kind = null, timer_done = 0, timer_start = now(), timer_paused = null, focus_minutes = 90, break_minutes = 1, rounds = 1; -- a plain timer running
set local role authenticated;
-- Room minutes come from heartbeats while the timer runs; the 60th minute rolls the daily drop once.
reset role;
update public.room_minutes set minutes = 0 where false;
insert into public.room_minutes (user_id, minutes) values ('00000000-0000-0000-0000-0000000000b3', 59.9);
update public.room_members set last_seen = now() - interval '40 seconds' where user_id = '00000000-0000-0000-0000-0000000000b3';
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b3","role":"authenticated"}';
do $$ begin
  perform public.room_heartbeat('focus');
  assert (select rolled and minutes >= 60 from public.my_timers() limit 1), 'daily roll happened at 60 minutes';
  perform public.room_heartbeat('focus');
  assert (select minutes < 61 from public.my_timers() limit 1), 'heartbeat spam earns nothing';
end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}';
-- A finished fireplace pays b2 and b3 (seated from the start), once; b5 joined later and gets nothing.
reset role;
update public.study_rooms set timer_kind = 'fireplace', timer_start = now() - interval '95 minutes', timer_done = 90, focus_minutes = 90, rounds = 1;
update public.room_members set joined_at = now() - interval '200 minutes' where user_id in ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000b3');
update public.room_members set joined_at = now() where user_id = '00000000-0000-0000-0000-0000000000b5';
set local role authenticated;
do $$ begin
  perform public.room_heartbeat('focus');
  assert (select count(*) from public.claim_room_prizes()) = 1, 'host prize claimed';
  perform public.room_heartbeat('focus');
  assert (select count(*) from public.claim_room_prizes()) = 0, 'prize paid once';
end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b5","role":"authenticated"}';
do $$ begin perform public.room_heartbeat('focus'); assert (select count(*) from public.claim_room_prizes()) = 0, 'late joiner gets nothing'; end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}';
-- A worn pet is sent with the desk items (three at most).
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}';
do $$ begin
  perform public.room_heartbeat('focus', array['laptop-basic', 'lamp-basic', 'pet-dog']);
  assert (select 'pet-dog' = any(items) from public.room_people() where me), 'pet shown to the room';
  begin perform public.room_heartbeat('focus', array['laptop-basic', 'lamp-basic', 'pet-dragon']); assert false, 'unknown pet';
  exception when check_violation then null; end;
end $$;
-- Drop chance: 5% + 5% per student, plus streak and weekly study bonuses.
reset role;
insert into public.room_minutes (user_id, day, minutes, rolled) values
  ('00000000-0000-0000-0000-0000000000b3', current_date - 1, 70, true), ('00000000-0000-0000-0000-0000000000b3', current_date - 2, 70, true);
insert into public.player_daily (user_id, day, level, study_minutes) values
  ('00000000-0000-0000-0000-0000000000b3', current_date - 8, 1, 100), ('00000000-0000-0000-0000-0000000000b3', current_date, 1, 700);
do $$ begin
  assert public.room_streak('00000000-0000-0000-0000-0000000000b3') = 3, 'streak counts today and the two days before';
  assert public.week_minutes('00000000-0000-0000-0000-0000000000b3') = 600, 'week minutes from running totals';
  assert abs(public.drop_chance('00000000-0000-0000-0000-0000000000b3', 3) - (0.05 + 0.15 + 0.06 + 0.02)) < 0.0001, 'chance = base + students + streak + weekly';
  assert public.drop_chance('00000000-0000-0000-0000-0000000000b4', 4) = 0.25, 'plain chance for 4 students';
end $$;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}';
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
