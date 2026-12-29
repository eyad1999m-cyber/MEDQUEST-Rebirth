-- Reverts supabase/migrations/0003_admin_flag.sql.
alter table public.profiles drop column if exists is_admin;
