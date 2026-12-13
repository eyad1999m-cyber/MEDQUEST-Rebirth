-- Reverts supabase/migrations/0001_init.sql. Deletes all synced cloud data: take a dump first.
-- Students' localStorage is untouched.
drop trigger if exists on_auth_user_created on auth.users;
drop table if exists public.cabinet_positions, public.focus_samples, public.cloud_imports, public.profiles;
drop function if exists public.handle_new_user(), public.touch();
