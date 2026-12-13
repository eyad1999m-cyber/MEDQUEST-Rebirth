-- MEDQUEST student ID card, phase P1: card fields and a registration-order student number.
-- Apply after 0001_init.sql. Rollback: supabase/rollback/0002_student_card.sql.

-- student_no comes from a sequence when the profile is created (handle_new_user runs on sign-up),
-- so the first student is 1, shown as 00001. A rolled-back sign-up can skip a number; numbers stay
-- unique and in order. Existing profiles get numbers in table order when this runs.
alter table public.profiles
  add column student_no bigint generated always as identity unique,
  add column full_name text check (char_length(btrim(full_name)) between 1 and 80),
  add column gender text check (gender in ('male', 'female')),
  -- Card fields from the owner's design. Empty university/specialization show "Not specified/selected".
  -- Rank and level come later from the level system and are not student-editable.
  add column academic_year smallint check (academic_year between 1 and 7),
  add column university text check (char_length(btrim(university)) between 1 and 120),
  add column specialization text check (char_length(btrim(specialization)) between 1 and 80),
  -- Character editor choices (outfit, hair, colours); same shape as localStorage medquest.avatar.v1.
  add column avatar jsonb not null default '{}'::jsonb
    check (jsonb_typeof(avatar) = 'object' and pg_column_size(avatar) <= 4096);

-- Students edit only their card fields. `update ... set student_no = default` would draw a new
-- number, so update is granted per column instead of on the whole table.
revoke update on public.profiles from authenticated;
grant update (display_name, full_name, gender, academic_year, university, specialization, avatar) on public.profiles to authenticated;
