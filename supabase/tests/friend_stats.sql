-- Checks for 0007_friend_stats.sql. Runs in one transaction and rolls back.
begin;
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000d1'), ('00000000-0000-0000-0000-0000000000d2'), ('00000000-0000-0000-0000-0000000000d3');
update public.profiles set full_name = 'S ' || right(id::text, 2), gender = 'male', academic_year = 1 where id::text like '%0000000000d_';
insert into public.friendships (requester, addressee, accepted_at) values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000d2', now()),
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000d3', null);
insert into public.player_daily (user_id, day, xp, level, study_minutes, questions, correct, bosses, streak) values
  ('00000000-0000-0000-0000-0000000000d2', current_date - 10, 100, 1, 300, 10, 5, 1, 1),
  ('00000000-0000-0000-0000-0000000000d2', current_date, 900, 1, 420, 30, 20, 4, 5),
  ('00000000-0000-0000-0000-0000000000d3', current_date, 50, 1, 10, 1, 1, 0, 1);
update public.profiles set last_active = now() where id = '00000000-0000-0000-0000-0000000000d2';

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}';
do $$ begin
  assert (select count(*) from public.friend_stats()) = 1, 'only accepted friends';
  assert (select xp = 900 and week_minutes = 120 and streak = 5 and bosses = 4 and last_active is not null from public.friend_stats()), 'friend numbers';
end $$;
reset role;
update public.profiles set show_stats = 'me', show_online = 'me' where id = '00000000-0000-0000-0000-0000000000d2';
update public.player_daily set day = current_date - 3 where user_id = '00000000-0000-0000-0000-0000000000d2' and day = current_date;
set local role authenticated;
do $$ begin
  assert (select xp is null and streak is null and last_active is null and bosses = 4 from public.friend_stats()), 'privacy hides stats and online, battles still friends';
end $$;
reset role;
update public.profiles set show_stats = 'friends' where id = '00000000-0000-0000-0000-0000000000d2';
set local role authenticated;
do $$ begin
  assert (select streak = 0 from public.friend_stats()), 'old streak has ended';
end $$;
set local role anon;
do $$ begin
  begin perform public.friend_stats(); raise exception 'anon read stats';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
select 'friend stats checks passed' as result;
rollback;
