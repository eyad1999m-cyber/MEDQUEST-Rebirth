-- Checks for 0009_global_leaderboard.sql and 0010_one_ranking.sql. Runs in one transaction and rolls back.
begin;
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000b1'), ('00000000-0000-0000-0000-0000000000b2'), ('00000000-0000-0000-0000-0000000000b3'), ('00000000-0000-0000-0000-0000000000b4');
update public.profiles set full_name = 'G ' || right(id::text, 2), gender = 'male', academic_year = 1 where id::text like '%0000000000b_';
insert into public.player_daily (user_id, day, xp, study_minutes) values
  ('00000000-0000-0000-0000-0000000000b1', current_date, 300, 50),
  ('00000000-0000-0000-0000-0000000000b2', current_date - 40, 5000, 10),
  ('00000000-0000-0000-0000-0000000000b2', current_date, 5100, 900),
  ('00000000-0000-0000-0000-0000000000b3', current_date, 800, 100),
  ('00000000-0000-0000-0000-0000000000b4', current_date, 9999, 9999);
update public.profiles set show_ranking = false where id = '00000000-0000-0000-0000-0000000000b4';
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
do $$ begin
  assert (select array_agg(right(id::text, 2) order by rank) from public.global_leaderboard('all') where id::text like '%0000000000b_') = '{b2,b3,b1}', 'all-time xp order, hidden b4 left out';
  assert (select array_agg(right(id::text, 2) order by rank) from public.global_leaderboard('month') where id::text like '%0000000000b_') = '{b3,b1,b2}', 'month resets: b2 gained 100';
  assert (select study_minutes = 900 from public.global_leaderboard('all') where id = '00000000-0000-0000-0000-0000000000b2'), 'study time beside xp';
  assert (select me from public.global_leaderboard('all') where id = '00000000-0000-0000-0000-0000000000b1'), 'my row marked';
end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b4","role":"authenticated"}';
do $$ begin
  assert (select rank = 0 and value = 9999 from public.global_leaderboard('all') where me), 'hidden student sees own number, no rank';
end $$;
reset role;
select 'global leaderboard checks passed' as result;
rollback;
