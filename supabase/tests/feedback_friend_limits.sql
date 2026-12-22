-- Run on a local Postgres (local-auth-stub.sql, then the migrations). Rolls back.
begin;
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000a1'), ('00000000-0000-0000-0000-0000000000a2');
update public.profiles set full_name = 'Student' where id in ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2');
do $$
declare n integer := 0; mine bigint; theirs bigint; r text;
begin
  select student_no into mine from public.profiles where id = '00000000-0000-0000-0000-0000000000a1';
  select student_no into theirs from public.profiles where id = '00000000-0000-0000-0000-0000000000a2';
  perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1"}', true);
  set local role authenticated;
  for i in 1..8 loop
    begin insert into public.feedback (stars, message, student_no) values (5, 'hi', theirs); n := n + 1; exception when raise_exception then null; end;
  end loop;
  assert n = 5, 'expected 5 messages, got ' || n;
  assert public.friend_request(theirs) = 'sent', 'a normal request still works';
  for i in 1..29 loop r := public.friend_request(999999000 + i); assert r = 'not_found', r; end loop;
  assert public.friend_request(999999999) = 'limit', 'the 31st try in 10 minutes stops';
  begin perform public.feedback_guard(); assert false, 'the guard is not callable'; exception when insufficient_privilege then null; end;
  reset role;
  assert (select bool_and(student_no = mine) from public.feedback), 'the student number comes from the account';
end $$;
rollback;
\echo feedback and friend limits checks passed
