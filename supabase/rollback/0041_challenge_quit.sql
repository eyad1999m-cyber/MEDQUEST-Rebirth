-- Rollback for 0041_challenge_quit.sql: the 0015 body, where a running challenge cannot be left.
create or replace function public.challenge_remove(challenge uuid) returns void
language sql volatile security definer set search_path = '' as $$
  delete from public.challenges c where c.id = challenge and (
    (c.challenger = auth.uid() and c.start_day is null)
    or (auth.uid() in (c.challenger, c.opponent) and c.start_day + c.days <= current_date));
$$;
