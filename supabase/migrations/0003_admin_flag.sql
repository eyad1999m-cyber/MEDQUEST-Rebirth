-- Admin flag for the owner's test tools (fill coins/level in preview builds).
-- Apply after 0002_student_card.sql. Rollback: supabase/rollback/0003_admin_flag.sql.
-- Not in the column-level update grant from 0002, so students cannot set it; only SQL
-- run with the service role or in the dashboard can, e.g.
--   update public.profiles set is_admin = true where id = (select id from auth.users where email = '...');
alter table public.profiles add column is_admin boolean not null default false;
