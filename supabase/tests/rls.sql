-- RLS checks for 0001_init.sql and 0002_student_card.sql. Runs in one transaction and rolls back, leaving no data.
-- Run: psql "$SUPABASE_TEST_DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls.sql
-- Use a test project or local database, never production.
begin;

insert into auth.users (id) values
  ('00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-00000000000b');

do $$ begin
  assert (select count(*) from public.profiles where id in
    ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b')) = 2,
    'every new account gets a profile';
end $$;

-- Student card (0002): numbers follow sign-up order and only card fields are editable.
do $$ begin
  assert (select (select student_no from public.profiles where id = '00000000-0000-0000-0000-00000000000b')
    = (select student_no from public.profiles where id = '00000000-0000-0000-0000-00000000000a') + 1),
    'student numbers follow sign-up order';
end $$;
create temp table card_before as select id, student_no from public.profiles;

-- Student A writes a sample and its position.
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
update public.profiles set full_name = 'Student A', gender = 'female', avatar = '{"outfit":"student"}',
  academic_year = 5, university = 'Cairo University', specialization = null;
do $$ begin
  begin
    update public.profiles set student_no = default;
    raise exception 'A changed own student number';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.profiles set is_admin = true;
    raise exception 'A made themselves admin';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.profiles set gender = 'other';
    raise exception 'gender outside male/female accepted';
  exception when check_violation then null;
  end;
  begin
    update public.profiles set academic_year = 8;
    raise exception 'academic year 8 accepted';
  exception when check_violation then null;
  end;
  begin
    update public.profiles set full_name = '  ';
    raise exception 'blank name accepted';
  exception when check_violation then null;
  end;
end $$;
insert into public.focus_samples (id, subject, topic, minutes, completed_at)
  values ('FL-00000000000000AA', 'Cardiology', 'Valves', 45, '2026-12-01T10:00:00Z');
insert into public.cabinet_positions (sample_id, page, shelf, slot, moved_at)
  values ('FL-00000000000000AA', 0, 0, 0, now());
update public.focus_samples set name = 'Edited', minutes = 600, completed_at = now()
  where id = 'FL-00000000000000AA';
do $$ begin
  assert (select minutes = 45 and completed_at = '2026-12-01T10:00:00Z' and name = 'Edited'
    from public.focus_samples where id = 'FL-00000000000000AA'), 'labels edit, study time is immutable';
  assert (select count(*) from public.profiles) = 1, 'A sees only own profile';
end $$;
do $$ begin
  begin delete from public.focus_samples; raise exception 'delete allowed'; exception when insufficient_privilege then null; end; -- since 0029
  assert (select count(*) from public.focus_samples) = 1, 'students cannot delete';
end $$;

-- Student B sees and changes nothing of A's.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
do $$ begin
  assert (select count(*) from public.focus_samples) = 0, 'B cannot read A samples';
  assert (select count(*) from public.cabinet_positions) = 0, 'B cannot read A positions';
  assert (select count(*) from public.profiles) = 1, 'B sees only own profile';
end $$;
update public.focus_samples set name = 'Hijacked';
update public.profiles set full_name = 'Hijacked' where id = '00000000-0000-0000-0000-00000000000a';
update public.cabinet_positions set slot = 5;
do $$ begin
  begin
    insert into public.focus_samples (user_id, id, subject, topic, minutes, completed_at)
      values ('00000000-0000-0000-0000-00000000000a', 'FL-00000000000000BB', 'X', 'Y', 10, now());
    raise exception 'B wrote a row as A';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.cabinet_positions (sample_id, page, shelf, slot, moved_at)
      values ('FL-00000000000000AA', 0, 0, 1, now());
    raise exception 'B placed A sample';
  exception when foreign_key_violation then null;
  end;
end $$;

-- Signed-out visitors (publishable key only) read nothing.
set local role anon;
do $$ begin
  begin
    perform 1 from public.focus_samples;
    raise exception 'anon read samples';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;
do $$ begin
  assert (select name = 'Edited' from public.focus_samples where id = 'FL-00000000000000AA'), 'B edit had no effect';
  assert (select full_name = 'Student A' and gender = 'female' and avatar = '{"outfit":"student"}'
    and academic_year = 5 and university = 'Cairo University' from public.profiles where id = '00000000-0000-0000-0000-00000000000a'), 'A card saved, B edit had no effect';
  assert not exists (select 1 from public.profiles p join card_before c using (id) where p.student_no <> c.student_no),
    'student numbers unchanged';
  assert (select slot = 0 from public.cabinet_positions where sample_id = 'FL-00000000000000AA'), 'B move had no effect';
end $$;

select 'rls checks passed' as result;
rollback;
