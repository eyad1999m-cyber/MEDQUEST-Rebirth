-- Checks for 0008_friends_leaderboard.sql. Runs in one transaction and rolls back.
begin;
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000c1'), ('00000000-0000-0000-0000-0000000000c2'), ('00000000-0000-0000-0000-0000000000c3'), ('00000000-0000-0000-0000-0000000000c4');
update public.profiles set full_name = 'L ' || right(id::text, 2), gender = 'male', academic_year = 1 where id::text like '%0000000000c_';
insert into public.friendships (requester, addressee, accepted_at) values
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000c2', now()),
  ('00000000-0000-0000-0000-0000000000c3', '00000000-0000-0000-0000-0000000000c1', now());
insert into public.player_daily (user_id, day, xp, study_minutes, questions, bosses, streak) values
  ('00000000-0000-0000-0000-0000000000c1', current_date, 500, 60, 10, 1, 1),
  ('00000000-0000-0000-0000-0000000000c2', current_date - 40, 100, 100, 5, 0, 1),
  ('00000000-0000-0000-0000-0000000000c2', current_date - 3, 400, 200, 20, 2, 2),
  ('00000000-0000-0000-0000-0000000000c2', current_date, 1000, 260, 30, 3, 4),
  ('00000000-0000-0000-0000-0000000000c3', current_date, 9000, 900, 90, 9, 9),
  ('00000000-0000-0000-0000-0000000000c4', current_date, 99999, 1, 1, 1, 1);
update public.profiles set show_stats = 'me' where id = '00000000-0000-0000-0000-0000000000c3';
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
do $$ begin
  assert (select count(*) from public.friends_leaderboard('week')) = 2, 'me + visible friend, not private or stranger';
  assert (select xp = 1000 from public.friends_leaderboard('all') where not me), 'all time = total';
  assert (select xp = 900 and study_minutes = 160 from public.friends_leaderboard('month') where not me), 'month gain';
  assert (select xp = 600 and bosses = 1 from public.friends_leaderboard('day') where not me), 'day gain';
  assert (select xp = 500 from public.friends_leaderboard('week') where me), 'me included';
  assert (select count(*) from public.friends_leaderboard('bad')) = 0, 'unknown period';
end $$;
reset role;
select 'leaderboard checks passed' as result;
rollback;
