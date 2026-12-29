-- Progress reset for every account (owner, 2026-12-21/22). Devices compare progress_epoch() with the last reset they
-- applied and clear their own progress once (src/cloud/progressReset.ts). It returns null (no reset) until a reset
-- is run: replace it with a new value and empty the progress tables in the same transaction.
-- Rollback: supabase/rollback/0028_progress_reset.sql
create or replace function public.progress_epoch() returns text
language sql immutable set search_path = '' as $$ select null::text $$;
revoke execute on function public.progress_epoch() from public, anon;
grant execute on function public.progress_epoch() to authenticated;
