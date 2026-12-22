-- Checks for 0035_open_hospitals.sql. Runs in one transaction and rolls back.
begin;
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000d7'), ('00000000-0000-0000-0000-0000000000d8');
update public.profiles set full_name = 'S ' || right(id::text, 2), gender = 'male', academic_year = 1 where id::text like '%0000000000d_';
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d7","role":"authenticated"}';
do $$ declare s record; begin
  select * into s from public.student_showcase('00000000-0000-0000-0000-0000000000d8');
  assert s.hospital = '{}' and s.archive = '[]' and s.books = '[]' and s.likes = 0 and not s.liked, 'stranger with nothing yet: empty, not locked';
  assert public.like_hospital('00000000-0000-0000-0000-0000000000d8', true);
  assert public.like_hospital('00000000-0000-0000-0000-0000000000d8', true);
  assert not public.like_hospital('00000000-0000-0000-0000-0000000000d7', true), 'no liking yourself';
  select * into s from public.student_showcase('00000000-0000-0000-0000-0000000000d8');
  assert s.likes = 1 and s.liked, 'one like, counted once';
  begin insert into public.hospital_likes values (auth.uid(), '00000000-0000-0000-0000-0000000000d8'); raise exception 'direct insert allowed';
  exception when insufficient_privilege then null; end;
end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d8","role":"authenticated"}';
update public.profiles set show_hospital = 'me' where id = auth.uid();
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d7","role":"authenticated"}';
do $$ begin
  assert (select hospital is null from public.student_showcase('00000000-0000-0000-0000-0000000000d8')), 'me still hides';
  perform public.like_hospital('00000000-0000-0000-0000-0000000000d8', false);
  assert (select likes = 0 from public.student_showcase('00000000-0000-0000-0000-0000000000d8')), 'unlike';
end $$;
reset role;
select 'open hospitals checks passed' as result;
rollback;
