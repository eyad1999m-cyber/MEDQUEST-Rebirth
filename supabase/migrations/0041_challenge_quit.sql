-- MEDQUEST: either student can leave a running study challenge. It is removed for both; nobody wins or loses.
-- Apply after 0040_hide_name.sql. Rollback: supabase/rollback/0041_challenge_quit.sql.
-- Replaces the body of challenge_remove (0015): the challenger withdraws at any time, the opponent once it started (before that they decline).
create or replace function public.challenge_remove(challenge uuid) returns void
language sql volatile security definer set search_path = '' as $$
  delete from public.challenges c where c.id = challenge and (
    c.challenger = auth.uid() or (c.opponent = auth.uid() and c.start_day is not null));
$$;
