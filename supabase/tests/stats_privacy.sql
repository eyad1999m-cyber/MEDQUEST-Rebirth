-- Checks for 0006_stats_privacy.sql. Runs in one transaction and rolls back, leaving no data.
-- Run after rls.sql and friends.sql: psql "$SUPABASE_TEST_DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/stats_privacy.sql
begin;
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000e1'), ('00000000-0000-0000-0000-0000000000e2');
update public.profiles set full_name = 'Student ' || right(id::text, 2), gender = 'male', academic_year = 2 where id::text like '%0000000000e_';
create temp table no as select right(id::text, 2) as who, student_no from public.profiles where id::text like '%0000000000e_';
grant select on no to authenticated;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}';
insert into public.player_daily (day, xp, level, study_minutes, questions, correct, bosses, streak)
  values (current_date, 120, 1, 90, 12, 9, 1, 3);
update public.player_daily set xp = 150 where day = current_date;
update public.profiles set show_stats = 'everyone', allow_requests = false, last_active = now();
do $$ begin
  assert (select xp = 150 from public.player_daily), 'own daily row saved';
  begin
    insert into public.player_daily (day) values (current_date - 30);
    raise exception 'old day accepted';
  exception when check_violation then null;
  end;
  begin
    insert into public.player_daily (user_id, day) values ('00000000-0000-0000-0000-0000000000e2', current_date);
    raise exception 'wrote as another student';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.player_daily set correct = 99;
    raise exception 'correct above questions accepted';
  exception when check_violation then null;
  end;
  begin
    update public.profiles set show_activity = 'everyone';
    raise exception 'activity cannot be public';
  exception when check_violation then null;
  end;
end $$;

insert into public.player_daily (day, xp) values (current_date, 170) on conflict (user_id, day) do update set day = excluded.day, xp = excluded.xp;
do $$ begin assert (select xp = 170 from public.player_daily), 'upsert as the app sends it'; end $$;

-- e2 cannot see e1's rows, and e1 turned requests off.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e2","role":"authenticated"}';
do $$ begin
  assert (select count(*) from public.player_daily) = 0, 'daily rows are own-row only';
  assert public.friend_request((select student_no from no where who = 'e1')) = 'closed', 'requests turned off';
end $$;
-- e1 asks e2, then e2 blocks e1: the request goes and e1 can no longer find e2.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}';
do $$ begin
  assert public.friend_request((select student_no from no where who = 'e2')) = 'sent', 'e1 asks e2';
end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e2","role":"authenticated"}';
select public.block_student('00000000-0000-0000-0000-0000000000e1');
do $$ begin
  assert (select count(*) from public.friends()) = 0, 'block ends the request';
  assert (select full_name = 'Student e1' from public.blocked_students()), 'block list';
  begin
    perform 1 from public.blocks;
    raise exception 'blocks readable directly';
  exception when insufficient_privilege then null;
  end;
end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}';
do $$ begin
  assert not exists (select 1 from public.friend_lookup((select student_no from no where who = 'e2'))), 'blocked: lookup hides';
  assert public.friend_request((select student_no from no where who = 'e2')) = 'not_found', 'blocked: no request';
end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e2","role":"authenticated"}';
select public.unblock_student('00000000-0000-0000-0000-0000000000e1');
do $$ begin
  assert (select count(*) from public.blocked_students()) = 0, 'unblocked';
end $$;

reset role;
select 'stats and privacy checks passed' as result;
rollback;
