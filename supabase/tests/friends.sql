-- Checks for 0004_friends.sql and 0005_friend_cards.sql. Runs in one transaction and rolls back, leaving no data.
-- Run: psql "$SUPABASE_TEST_DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/friends.sql
-- Use a test project or local database, never production.
begin;

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000f1'),
  ('00000000-0000-0000-0000-0000000000f2'),
  ('00000000-0000-0000-0000-0000000000f3'),
  ('00000000-0000-0000-0000-0000000000f4');
-- f4 never finished the card, so it cannot be found.
update public.profiles set full_name = 'Student ' || right(id::text, 2), gender = 'male', academic_year = 3
  where id <> '00000000-0000-0000-0000-0000000000f4' and id::text like '%0000000000f_';
create temp table no as select right(id::text, 2) as who, student_no from public.profiles where id::text like '%0000000000f_';
grant select on no to authenticated, anon;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';
do $$ begin
  assert public.friend_request((select student_no from no where who = 'f2')) = 'sent', 'f1 asks f2';
  assert public.friend_request((select student_no from no where who = 'f2')) = 'exists', 'no duplicate';
  assert public.friend_request((select student_no from no where who = 'f1')) = 'self', 'cannot add self';
  assert public.friend_request((select student_no from no where who = 'f4')) = 'not_found', 'cardless student hidden';
  assert public.friend_request(999999999) = 'not_found', 'unknown ID';
  assert public.friend_request((select student_no from no where who = 'f3')) = 'sent', 'f1 asks f3';
  assert (select full_name = 'Student f2' and state = 'outgoing' from public.friends()
    where student_no = (select student_no from no where who = 'f2')), 'outgoing request shows the card (0005)';
  assert (select state = 'outgoing' and full_name = 'Student f2' and academic_year = 3 from public.friend_lookup((select student_no from no where who = 'f2'))), 'lookup shows card and state';
  assert (select state = 'self' from public.friend_lookup((select student_no from no where who = 'f1'))), 'lookup of own ID';
  assert not exists (select 1 from public.friend_lookup((select student_no from no where who = 'f4'))), 'cardless student not found';
  begin
    perform 1 from public.friendships;
    raise exception 'table readable directly';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.friendships values ('00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-0000000000f3', now(), now());
    raise exception 'forged a friendship';
  exception when insufficient_privilege then null;
  end;
  assert (select count(*) from public.profiles) = 1, 'profiles still own-row only';
end $$;

-- f2 sees the incoming request with the name, and f1 cannot accept on f2's behalf.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f2","role":"authenticated"}';
do $$ begin
  assert (select full_name = 'Student f1' and state = 'incoming' from public.friends()), 'f2 sees who asked';
end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';
select public.friend_accept('00000000-0000-0000-0000-0000000000f2');
do $$ begin
  assert (select state = 'outgoing' from public.friends() where student_no = (select student_no from no where who = 'f2')), 'requester cannot self-accept';
end $$;

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f2","role":"authenticated"}';
select public.friend_accept('00000000-0000-0000-0000-0000000000f1');
do $$ begin
  assert (select state = 'friend' from public.friends()), 'f2 accepted';
end $$;

-- f3 adds f1 back, which accepts f1's request; then unfriends.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f3","role":"authenticated"}';
do $$ begin
  assert (select state = 'incoming' from public.friend_lookup((select student_no from no where who = 'f1'))), 'lookup sees incoming';
  assert (select state = 'none' from public.friend_lookup((select student_no from no where who = 'f2'))), 'lookup of a stranger';
  assert public.friend_request((select student_no from no where who = 'f1')) = 'accepted', 'adding back accepts';
  assert (select count(*) from public.friends() where state = 'friend') = 1, 'f3 has one friend';
  assert (select count(*) from public.friends()) = 1, 'f3 does not see f1-f2';
end $$;
select public.friend_remove('00000000-0000-0000-0000-0000000000f1');
-- f3 cannot remove a pair it is not in.
select public.friend_remove('00000000-0000-0000-0000-0000000000f2');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';
do $$ begin
  assert (select count(*) from public.friends()) = 1 and (select full_name = 'Student f2' and state = 'friend' from public.friends()),
    'f1 keeps f2 only';
end $$;

set local role anon;
do $$ begin
  begin
    perform public.friends();
    raise exception 'anon listed friends';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.friend_lookup(1);
    raise exception 'anon looked up a card';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;
select 'friends checks passed' as result;
rollback;
