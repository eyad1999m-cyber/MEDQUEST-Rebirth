-- Checks for 0050_everyone_on_board.sql. Runs in one transaction and rolls back.
begin;
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000b1'), ('00000000-0000-0000-0000-0000000000b2'), ('00000000-0000-0000-0000-0000000000b3');
update public.profiles set full_name = 'Real ' || right(id::text, 2), gender = 'male', academic_year = 1 where id::text like '%0000000000b_' and id::text like '%b1' or id::text like '%b2' or id::text like '%b3';
update public.profiles set show_ranking = false where id = '00000000-0000-0000-0000-0000000000b2';
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
do $$ begin
  assert exists (select 1 from public.global_leaderboard('all') where full_name = 'Real b3' and value = 0), 'a student with nothing yet is listed';
  assert exists (select 1 from public.global_leaderboard('all') where full_name = 'Doctor' and id is null and student_no is null), 'hidden from ranking shows as Doctor';
  assert not exists (select 1 from public.global_leaderboard('all') where full_name = 'Real b2'), 'hidden name never sent';
  assert exists (select 1 from public.global_leaderboard('all') where me and rank > 0), 'I have a place';
end $$;
reset role;
select 'everyone on board checks passed' as result;
rollback;
