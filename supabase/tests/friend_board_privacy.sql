-- Checks for 0013_friend_board_privacy.sql. Runs in one transaction and rolls back.
begin;
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000e1'), ('00000000-0000-0000-0000-0000000000e2');
update public.profiles set full_name = 'F ' || right(id::text, 2), gender = 'male', academic_year = 1 where id::text like '%0000000000e_';
insert into public.friendships (requester, addressee, accepted_at) values ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000e2', now());
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}';
do $$ begin
  assert (select count(*) from public.friends_leaderboard('week')) = 2, 'friends with no saved stats still show';
  assert (select xp = 0 from public.friends_leaderboard('week') where not me), 'at zero';
end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e2","role":"authenticated"}';
update public.profiles set show_friend_board = false where id = '00000000-0000-0000-0000-0000000000e2';
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}';
do $$ begin
  assert (select count(*) from public.friends_leaderboard('week')) = 1, 'hidden friend left out';
end $$;
reset role;
select 'friend board privacy checks passed' as result;
rollback;
