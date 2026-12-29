-- Checks for 0038_admin_students.sql and 0044_admin_students_in_order.sql. Runs in one transaction and rolls back.
begin;
insert into auth.users (id) select ('00000000-0000-0000-0000-0000000000b' || n)::uuid from generate_series(1, 4) n;
update public.profiles set full_name = 'B ' || right(id::text, 2), gender = 'male', academic_year = 1, books = '[]', avatar = '{"gender":"male","hat":"x"}' where id::text like '%0000000000b_';
update public.profiles set is_admin = true where id::text like '%0000000000b1' or id::text like '%0000000000b4';
update public.profiles set last_active = case right(id::text, 2) when 'b2' then now() - interval '8 days' when 'b3' then null else now() end where id::text like '%0000000000b_';
insert into auth.users (id) select gen_random_uuid() from generate_series(1, 60);
create temp table everyone as select count(*) total from public.profiles;
grant all on everyone to authenticated;
create temp table who as select right(id::text, 2) k, id, student_no no from public.profiles where id::text like '%0000000000b_';
grant all on who to authenticated;
insert into public.player_daily (user_id, day, xp, study_minutes) select id, current_date, 50, 60 from who where k in ('b2', 'b3');
insert into public.coin_devices (user_id, device, earned, spent) select id, id, 90, 0 from who where k in ('b2', 'b3');
insert into public.focus_samples (user_id, id, subject, topic, minutes, completed_at) select id, 'FL-1', 's', 't', 25, now() from who where k = 'b2';
insert into public.friendships (requester, addressee, accepted_at) select a.id, b.id, now() from who a, who b where a.k = 'b2' and b.k = 'b3';
insert into public.teams (id, name, owner) select 'aaaaaaaa-0000-0000-0000-000000000001', 'Team', id from who where k = 'b2';
insert into public.team_members (team_id, user_id, joined_at) select 'aaaaaaaa-0000-0000-0000-000000000001', id, now() from who where k in ('b2', 'b3');
insert into public.study_rooms (id, code, name, host) select 'aaaaaaaa-0000-0000-0000-000000000002', 9876, 'Room', id from who where k = 'b2';
insert into public.room_members (room_id, user_id) select 'aaaaaaaa-0000-0000-0000-000000000002', id from who where k in ('b2', 'b3');
set local role authenticated;
-- A student can do none of it.
select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true) from who where k = 'b3';
do $$ declare n bigint := (select no from who where k = 'b2'); begin
  begin perform public.admin_students(''); raise exception 'a student searched'; exception when insufficient_privilege then null; end;
  begin perform public.admin_reset_student(n); raise exception 'a student reset another'; exception when insufficient_privilege then null; end;
  begin perform public.admin_remove_student(n); raise exception 'a student removed another'; exception when insufficient_privilege then null; end;
  begin perform public.admin_target(n); raise exception 'helper is open'; exception when insufficient_privilege then null; end;
  begin perform 1 from public.student_resets; raise exception 'resets are readable'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true) from who where k = 'b1';
do $$ declare n bigint := (select no from who where k = 'b2'); begin
  begin perform public.admin_reset_student((select no from who where k = 'b1')); raise exception 'reset myself'; exception when insufficient_privilege then null; end;
  begin perform public.admin_remove_student((select no from who where k = 'b4')); raise exception 'removed an admin'; exception when insufficient_privilege then null; end;
  assert (select count(*) from public.admin_students('b b')) = 4, 'by name';
  assert (select full_name from public.admin_students('MQ-' || lpad(n::text, 6, '0'))) = 'B b2', 'by number';
  assert (select count(*) from public.admin_students('%')) = 0, 'no wildcards';
  assert (select array_agg(full_name) from public.admin_students('b b', true)) = array['B b3', 'B b2'], 'not opened for 7 days: never opened first, then the longest away';
  assert (select array_agg(student_no) from public.admin_students(null)) = (select array_agg(student_no order by student_no) from public.admin_students('')), 'by number, first to last';
  assert (select count(*) from public.admin_students('')) = (select total from everyone), 'every account, not only 50';
  assert public.progress_epoch() = 'reset-2026-12-22', 'the admin is not reset';
  perform public.admin_reset_student(n);
end $$;
select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true) from who where k = 'b2';
do $$ begin
  assert public.progress_epoch() like 'student-%', 'this student has a new epoch';
  assert public.coins_sync((select id from who where k = 'b2'), 90, 0) is null, 'the old device brings nothing back';
  assert public.coins_sync(gen_random_uuid(), 5, 0) = 5, 'a cleared device starts again';
end $$;
reset role;
do $$ declare t uuid := (select id from who where k = 'b2'); begin
  assert not exists (select 1 from public.player_daily where user_id = t) and not exists (select 1 from public.focus_samples where user_id = t), 'progress is gone';
  assert (select avatar = '{"again":true,"gender":"male"}' and full_name = 'B b2' from public.profiles where id = t), 'card stays, doctor again';
  assert (select count(*) from public.friendships where requester = t) = 1 and (select owner = t from public.teams where name = 'Team'), 'friends and team stay';
  assert (select count(*) from public.player_daily where user_id = (select id from who where k = 'b3')) = 1
    and (select count(*) from public.coin_devices where user_id = (select id from who where k = 'b3')) = 1, 'the other student is untouched';
end $$;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true) from who where k = 'b1';
select public.admin_remove_student(no) from who where k = 'b2';
reset role;
do $$ declare t uuid := (select id from who where k = 'b2'); o uuid := (select id from who where k = 'b3'); begin
  assert not exists (select 1 from auth.users where id = t) and not exists (select 1 from public.profiles where id = t)
    and not exists (select 1 from public.student_resets where user_id = t) and not exists (select 1 from public.reset_devices where user_id = t), 'the account is gone';
  assert (select owner = o from public.teams where name = 'Team') and (select host = o from public.study_rooms where code = 9876), 'the others keep team and room';
  assert exists (select 1 from public.profiles where id = o), 'the other student is untouched';
  assert not has_function_privilege('anon', 'public.admin_remove_student(bigint)', 'execute') and not has_function_privilege('anon', 'public.admin_reset_student(bigint)', 'execute')
    and not has_function_privilege('anon', 'public.admin_students(text, boolean)', 'execute'), 'signed-in only';
end $$;
select 'admin students checks passed' as result;
rollback;
