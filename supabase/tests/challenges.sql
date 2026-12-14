-- Checks for 0015_challenges.sql. Runs in one transaction and rolls back.
begin;
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000a1'), ('00000000-0000-0000-0000-0000000000a2'), ('00000000-0000-0000-0000-0000000000a3');
update public.profiles set full_name = 'C ' || right(id::text, 2), gender = 'male', academic_year = 1 where id::text like '%0000000000a_';
insert into public.friendships (requester, addressee, accepted_at) values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2', now());
insert into public.player_daily (user_id, day, xp, study_minutes) values
  ('00000000-0000-0000-0000-0000000000a1', current_date - 1, 100, 10), ('00000000-0000-0000-0000-0000000000a1', current_date, 400, 70),
  ('00000000-0000-0000-0000-0000000000a2', current_date - 1, 900, 10), ('00000000-0000-0000-0000-0000000000a2', current_date, 1000, 200);
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
do $$ begin
  assert public.challenge_send('00000000-0000-0000-0000-0000000000a3', 'xp', 3) = 'not_friend', 'friends only';
  assert public.challenge_send('00000000-0000-0000-0000-0000000000a2', 'xp', 3) = 'sent', 'sent';
  assert (select state from public.my_challenges()) = 'outgoing', 'outgoing';
  begin perform * from public.challenges; assert false, 'table closed';
  exception when insufficient_privilege then null; end;
end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a2","role":"authenticated"}';
do $$ declare c record; begin
  select * into c from public.my_challenges();
  assert c.state = 'incoming', 'incoming';
  perform public.challenge_respond(c.id, true);
  select * into c from public.my_challenges();
  assert c.state = 'active' and c.mine = 100 and c.theirs = 300 and c.ends_on = current_date + 3, 'scores from today';
end $$;
reset role;
select 'challenge checks passed' as result;
rollback;
