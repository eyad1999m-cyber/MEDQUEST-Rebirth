-- Checks for 0032_trophies.sql. Runs in one transaction and rolls back.
begin;
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000c7'), ('00000000-0000-0000-0000-0000000000c8'), ('00000000-0000-0000-0000-0000000000c9');
update public.profiles set full_name = 'S ' || right(id::text, 2), gender = 'male', academic_year = 1 where id::text like '%0000000000c_';
insert into public.friendships (requester, addressee, accepted_at) values ('00000000-0000-0000-0000-0000000000c7', '00000000-0000-0000-0000-0000000000c8', now());
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c8","role":"authenticated"}';
update public.profiles set trophies = '{"wins":{"staph":2},"flawless":[],"solo":[],"done":{}}' where id = auth.uid();
do $$ begin
  begin update public.profiles set trophies = '[]' where id = auth.uid(); raise exception 'array accepted';
  exception when check_violation then null; end;
end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c7","role":"authenticated"}';
do $$ begin
  assert (select trophies -> 'wins' ->> 'staph' = '2' from public.student_showcase('00000000-0000-0000-0000-0000000000c8')), 'friend sees books by default';
end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c9","role":"authenticated"}';
do $$ begin
  assert (select trophies is null from public.student_showcase('00000000-0000-0000-0000-0000000000c8')), 'stranger does not, while battles are friends only';
end $$;
reset role;
select 'trophies checks passed' as result;
rollback;
