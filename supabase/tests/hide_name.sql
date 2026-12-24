-- Checks for 0040_hide_name.sql. Runs in one transaction and rolls back.
begin;
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000f7'), ('00000000-0000-0000-0000-0000000000f8');
update public.profiles set full_name = 'Real ' || right(id::text, 2), gender = 'male', academic_year = 1 where id::text like '%0000000000f_';
insert into public.player_daily (user_id, day, xp, level, study_minutes) select id, current_date, 500, 3, 60 from public.profiles where id::text like '%0000000000f_';
update public.profiles set hide_name = true where id = '00000000-0000-0000-0000-0000000000f8';
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f7","role":"authenticated"}';
do $$ begin
  assert exists (select 1 from public.global_leaderboard('all') where full_name = 'Doctor' and student_no is null and id is null), 'hidden shows as Doctor';
  assert not exists (select 1 from public.global_leaderboard('all') where full_name = 'Real f8'), 'real name not shown';
end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f8","role":"authenticated"}';
do $$ begin
  assert exists (select 1 from public.global_leaderboard('all') where full_name = 'Real f8' and me), 'I still see my own name';
end $$;
reset role;
select 'hide name checks passed' as result;
rollback;
