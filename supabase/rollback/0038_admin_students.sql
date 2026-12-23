-- Rollback for 0038. Resets and removals already done stay done. reset_devices and its trigger stay: the 2026-12-22 reset needs them.
drop function if exists public.admin_remove_student(bigint), public.admin_reset_student(bigint), public.admin_students(text, boolean), public.admin_target(bigint);
create or replace function public.progress_epoch() returns text
language sql immutable security invoker set search_path = '' as $$ select 'reset-2026-12-22'::text $$;
drop table if exists public.student_resets;
