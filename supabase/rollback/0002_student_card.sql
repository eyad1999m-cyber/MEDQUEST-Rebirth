-- Reverts supabase/migrations/0002_student_card.sql. Deletes every student's card fields and
-- student number: take a dump first. Numbers are not reusable after this.
alter table public.profiles
  drop column if exists student_no,
  drop column if exists full_name,
  drop column if exists gender,
  drop column if exists academic_year,
  drop column if exists university,
  drop column if exists specialization,
  drop column if exists avatar;
grant update on public.profiles to authenticated;
