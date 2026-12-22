-- Checks for 0030_patient_care.sql. Runs in one transaction and rolls back.
begin;
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000f1'), ('00000000-0000-0000-0000-0000000000f2');
update public.profiles set full_name = 'P ' || right(id::text, 2), gender = 'male', academic_year = 1 where id::text like '%0000000000f_';
insert into public.friendships (requester, addressee, accepted_at) values ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000f2', now());
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';
insert into public.hospitals (state) values ('{}');
do $$ begin
  update public.hospitals set care = '{"ward":{"patient":1},"history":[]}';
  assert found and (select care #>> '{ward,patient}' from public.hospitals) = '1', 'own care saved';
  begin update public.hospitals set care = '[]'; raise exception 'accepted an array'; exception when check_violation then null; end;
  begin update public.hospitals set care = jsonb_build_object('x', (select string_agg(md5(i::text), '') from generate_series(1, 6000) i)); raise exception 'accepted a huge record'; exception when check_violation then null; end;
end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f2","role":"authenticated"}';
do $$ begin
  assert (select count(*) from public.friend_hospitals()) = 1, 'friend sees the hospital';
  assert (select to_jsonb(h)::text from public.friend_hospitals() h) not like '%ward%', 'but not the patient records';
  assert (select count(*) from public.hospitals) = 0, 'no direct read';
  update public.hospitals set care = '{}'; assert not found, 'no edit of others';
end $$;
rollback;
\echo patient care checks passed
