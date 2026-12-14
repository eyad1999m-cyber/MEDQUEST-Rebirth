-- Checks for 0012_teams.sql. Runs in one transaction and rolls back.
begin;
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000d1'), ('00000000-0000-0000-0000-0000000000d2'), ('00000000-0000-0000-0000-0000000000d3');
update public.profiles set full_name = 'T ' || right(id::text, 2), gender = 'male', academic_year = 1 where id::text like '%0000000000d_';
insert into public.friendships (requester, addressee, accepted_at) values ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000d2', now());
insert into public.player_daily (user_id, day, xp, study_minutes) values ('00000000-0000-0000-0000-0000000000d2', current_date, 400, 60);
create temp table t (id uuid); grant all on t to authenticated;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}';
insert into t select public.team_create('Night owls');
do $$ begin
  assert public.team_invite((select id from t), '00000000-0000-0000-0000-0000000000d3') = 'not_friend', 'only friends';
  assert public.team_invite((select id from t), '00000000-0000-0000-0000-0000000000d2') = 'sent', 'invite friend';
  assert public.team_invite((select id from t), '00000000-0000-0000-0000-0000000000d2') = 'already', 'no double invite';
  assert (select count(*) from public.team_leaderboard((select id from t), 'all')) = 1, 'invited friend not on board yet';
end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d3","role":"authenticated"}';
do $$ begin
  assert (select count(*) from public.team_leaderboard((select id from t), 'all')) = 0, 'outsider sees nothing';
  begin perform * from public.teams; assert false, 'teams table closed';
  exception when insufficient_privilege then null; end;
end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d2","role":"authenticated"}';
do $$ begin
  assert (select not joined and invited_by = 'T d1' from public.my_teams()), 'invitation listed';
  perform public.team_respond((select id from t), true);
  assert (select xp from public.team_leaderboard((select id from t), 'all') where me) = 400, 'joined, on the board';
  assert (select count(*) from public.team_leaderboard((select id from t), 'week')) = 2, 'both members';
end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}';
do $$ begin
  perform public.team_leave((select id from t));
  assert not exists (select 1 from public.my_teams()), 'owner leaving deletes the team';
end $$;
reset role;
select 'team checks passed' as result;
rollback;
