-- Checks for 0031_showcase.sql. Runs in one transaction and rolls back.
begin;
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000b7'), ('00000000-0000-0000-0000-0000000000b8'), ('00000000-0000-0000-0000-0000000000b9');
update public.profiles set full_name = 'S ' || right(id::text, 2), gender = 'male', academic_year = 1 where id::text like '%0000000000b_';
insert into public.friendships (requester, addressee, accepted_at) values ('00000000-0000-0000-0000-0000000000b7', '00000000-0000-0000-0000-0000000000b8', now());
insert into public.hospitals (user_id, state, care) values ('00000000-0000-0000-0000-0000000000b8', '{"lv":1}', '{"history":[{"patient":1}]}');
update public.profiles set books = '[{"title":"Anatomy"}]' where id = '00000000-0000-0000-0000-0000000000b8';
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b7","role":"authenticated"}';
do $$ declare s record; begin
  select * into s from public.student_showcase('00000000-0000-0000-0000-0000000000b8');
  assert s.hospital is not null and s.books is null and s.archive is null, 'friend: hospital yes, books and archive off by default';
end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b8","role":"authenticated"}';
update public.profiles set show_books = 'everyone', show_archive = 'friends' where id = '00000000-0000-0000-0000-0000000000b8';
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b9","role":"authenticated"}';
do $$ declare s record; begin
  select * into s from public.student_showcase('00000000-0000-0000-0000-0000000000b8');
  assert s.hospital is null and s.books is not null and s.archive is null, 'stranger: only what is shared with everyone';
end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b7","role":"authenticated"}';
do $$ begin
  assert (select archive is not null from public.student_showcase('00000000-0000-0000-0000-0000000000b8')), 'friend sees archive once shared';
end $$;
reset role;
select 'showcase checks passed' as result;
rollback;
