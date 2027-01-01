-- Checks for 0037_admin_overview.sql. Runs in one transaction and rolls back.
begin;
insert into auth.users (id) select ('00000000-0000-0000-0000-0000000000e' || n)::uuid from generate_series(1, 3) n;
update public.profiles set full_name = 'E ' || right(id::text, 2), gender = 'male', academic_year = 1, last_active = null where id::text like '%0000000000e_';
update public.profiles set is_admin = true, last_active = now() where id = '00000000-0000-0000-0000-0000000000e1';
update public.profiles set last_active = now() - interval '2 days' where id = '00000000-0000-0000-0000-0000000000e2';
insert into public.player_daily (user_id, day, study_minutes, xp)
  select '00000000-0000-0000-0000-0000000000e2', (now() at time zone 'Africa/Cairo')::date - n, 100 - n, 200 - n from (values (0), (2), (10)) v(n);
insert into public.player_daily (user_id, day, study_minutes) values ('00000000-0000-0000-0000-0000000000e3', (now() at time zone 'Africa/Cairo')::date, 500);
create temp table before (j json);
grant all on before to authenticated;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e2","role":"authenticated"}';
do $$ begin
  perform public.admin_overview(); raise exception 'a student read it';
exception when insufficient_privilege then null; end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}';
insert into before select public.admin_overview();
reset role;
do $$ declare j json := (select b.j from before b); mine json; begin
  assert (j -> 'counts' ->> 'total')::int = (select count(*) from public.profiles), 'total';
  assert (j -> 'counts' ->> 'week')::int - (j -> 'counts' ->> 'day')::int >= 1, 'two days ago is in the week, not the day';
  assert json_array_length(j -> 'days') = 14 and (j -> 'days' -> 13 ->> 'students')::int >= 2, '14 days, today last';
  assert (j ->> 'db_bytes')::bigint > 0, 'size';
  select t into mine from json_array_elements(j -> 'top') t where t ->> 'full_name' = 'E e2';
  assert (mine ->> 'days')::int = 2 and (mine ->> 'minutes')::int = 10 and (mine ->> 'xp')::int = 10, 'the week only, without what came before it';
  assert (select count(*) from json_array_elements(j -> 'top') t where t ->> 'full_name' = 'E e1') = 0, 'no saved day, not listed';
  assert not has_function_privilege('anon', 'public.admin_overview()', 'execute'), 'signed-in only';
end $$;
select 'admin overview checks passed' as result;
rollback;
