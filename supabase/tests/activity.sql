-- Checks for 0014_activity.sql. Runs in one transaction and rolls back.
begin;
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000f1'), ('00000000-0000-0000-0000-0000000000f2'), ('00000000-0000-0000-0000-0000000000f3');
update public.profiles set full_name = 'A ' || right(id::text, 2), gender = 'male', academic_year = 1 where id::text like '%0000000000f_';
insert into public.friendships (requester, addressee, accepted_at) values ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000f2', now());
insert into public.player_daily (user_id, day, level, streak, bosses, study_minutes) values
  ('00000000-0000-0000-0000-0000000000f2', current_date - 1, 2, 6, 9, 590),
  ('00000000-0000-0000-0000-0000000000f3', current_date - 1, 1, 1, 0, 0);
insert into public.player_daily (user_id, day, level, streak, bosses, study_minutes) values
  ('00000000-0000-0000-0000-0000000000f2', current_date, 3, 7, 10, 610),
  ('00000000-0000-0000-0000-0000000000f3', current_date, 5, 1, 0, 0);
update public.player_daily set streak = 7 where user_id = '00000000-0000-0000-0000-0000000000f2' and day = current_date; -- no change, no event
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';
do $$ begin
  assert (select array_agg(kind || value order by kind) from public.friends_feed()) = '{bosses10,hours10,level3,streak7}', 'friend milestones, stranger left out';
  begin perform * from public.activity; assert false, 'activity table closed';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
update public.profiles set show_activity = 'me' where id = '00000000-0000-0000-0000-0000000000f2';
set local role authenticated;
do $$ begin
  assert not exists (select 1 from public.friends_feed()), 'hidden activity';
end $$;
reset role;
select 'activity checks passed' as result;
rollback;
