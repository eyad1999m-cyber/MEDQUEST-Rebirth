-- Rollback for 0037. Only the admin's Students page calls it; no data is lost.
drop function if exists public.admin_overview();
