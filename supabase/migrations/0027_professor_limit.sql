-- MEDQUEST security: the Professor AI daily limit moves from Worker memory to the database, and unused rights go.
-- Apply after 0020. Safe before or after the Worker deploy. Rollback: supabase/rollback/0027_professor_limit.sql.

-- 0020's limiter, now one call at a time per student, so parallel requests cannot all pass the count.
create or replace function public.rate_ok(act text, max_calls integer, secs integer) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
begin
  if auth.uid() is null then return false; end if;
  perform pg_advisory_xact_lock(hashtextextended('rate:' || auth.uid()::text, 0));
  delete from public.rate_log where user_id = auth.uid() and at < now() - interval '1 day';
  if (select count(*) from public.rate_log where user_id = auth.uid() and action = act
      and at > now() - make_interval(secs => secs)) >= max_calls then return false; end if;
  insert into public.rate_log (user_id, action) values (auth.uid(), act);
  return true;
end $$;

-- The Worker calls this with the student's own token before each Gemini request. 40 tries per 24 hours:
-- the app stops at 20 answers, and one question can cost 2 tries (stream, then plain).
create function public.professor_ok() returns boolean
language sql volatile security definer set search_path = '' as $$
  select public.rate_ok('professor', 40, 86400);
$$;
revoke execute on function public.professor_ok() from public, anon;
grant execute on function public.professor_ok() to authenticated;

-- Trigger functions are never called directly.
revoke execute on function public.activity_from_award(), public.activity_from_stats() from public, anon, authenticated;
-- Rights no policy uses (students never delete or truncate these tables).
revoke delete, truncate, references, trigger on public.profiles, public.focus_samples, public.cabinet_positions, public.cloud_imports from authenticated;
