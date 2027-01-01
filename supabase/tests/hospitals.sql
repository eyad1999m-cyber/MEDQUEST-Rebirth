-- Checks for 0026_hospitals.sql. Runs in one transaction and rolls back.
begin;
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000e1'), ('00000000-0000-0000-0000-0000000000e2'), ('00000000-0000-0000-0000-0000000000e3');
update public.profiles set full_name = 'S ' || right(id::text, 2), gender = 'male', academic_year = 1 where id::text like '%0000000000e_';
insert into public.friendships (requester, addressee, accepted_at) values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000e2', now()),
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000e3', null);

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e2","role":"authenticated"}';
insert into public.hospitals (state) values ('{"departments":{"lab":2}}');
insert into public.hospitals (state) values ('{"departments":{"lab":3}}') on conflict (user_id) do update set state = excluded.state;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e3","role":"authenticated"}';
insert into public.hospitals (state) values ('{}');
do $$ begin
  assert (select count(*) from public.friend_hospitals()) = 0, 'a waiting request sees nothing';
  begin insert into public.hospitals (user_id, state) values ('00000000-0000-0000-0000-0000000000e1', '{}'); raise exception 'wrote for someone else';
  exception when insufficient_privilege then null; end;
  begin update public.hospitals set state = '[]'; raise exception 'accepted an array';
  exception when check_violation then null; end;
  begin update public.hospitals set state = jsonb_build_object('x', (select string_agg(md5(i::text), '') from generate_series(1, 400) i)); raise exception 'accepted a huge state';
  exception when check_violation then null; end;
end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}';
do $$ begin
  assert (select count(*) from public.hospitals) = 0, 'no direct read of others';
  assert (select count(*) = 1 and max(state #>> '{departments,lab}') = '3' from public.friend_hospitals()), 'accepted friend only, newest state';
  update public.hospitals set state = '{}';
  assert not found, 'cannot edit a friend';
end $$;
reset role;
update public.profiles set show_hospital = 'me' where id = '00000000-0000-0000-0000-0000000000e2';
set local role authenticated;
do $$ begin assert (select count(*) from public.friend_hospitals()) = 0, 'privacy hides the hospital'; end $$;
reset role;
update public.profiles set show_hospital = 'friends' where id = '00000000-0000-0000-0000-0000000000e2';
set local role authenticated;
do $$ begin
  assert (select count(*) from public.friend_hospitals()) = 1, 'shared again';
  perform public.block_student('00000000-0000-0000-0000-0000000000e2');
  assert (select count(*) from public.friend_hospitals()) = 0, 'blocking hides the hospital';
end $$;
set local role anon;
do $$ begin
  begin perform public.friend_hospitals(); raise exception 'anon read hospitals';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
select 'hospital checks passed' as result;
rollback;
