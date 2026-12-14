-- MEDQUEST Social Hub S5: study challenges between two friends.
-- Apply after 0014_activity.sql. Rollback: supabase/rollback/0015_challenges.sql.
-- Who gains more XP or study time over 1, 3 or 7 days, counted from the day the challenge is accepted,
-- using the same saved daily totals as the leaderboards. Game score duels wait for the Game Arena work.
create table public.challenges (
  id uuid primary key default gen_random_uuid(),
  challenger uuid not null references public.profiles (id) on delete cascade,
  opponent uuid not null references public.profiles (id) on delete cascade,
  metric text not null check (metric in ('xp', 'study')),
  days integer not null check (days in (1, 3, 7)),
  created_at timestamptz not null default now(),
  start_day date, -- set when accepted
  check (challenger <> opponent)
);
create index challenges_challenger on public.challenges (challenger);
create index challenges_opponent on public.challenges (opponent);
alter table public.challenges enable row level security;
revoke all on public.challenges from public, anon, authenticated;

-- Gain of one student between two days (from the start of first to the start of last).
create function public.gain(who uuid, metric text, first date, last date) returns integer
language sql stable security definer set search_path = '' as $$
  select coalesce((select case metric when 'xp' then d.xp else d.study_minutes end from public.player_daily d
      where d.user_id = who and d.day < last order by d.day desc limit 1), 0)
    - coalesce((select case metric when 'xp' then d.xp else d.study_minutes end from public.player_daily d
      where d.user_id = who and d.day < first order by d.day desc limit 1), 0);
$$;
revoke execute on function public.gain(uuid, text, date, date) from public, anon, authenticated;

-- Returns 'sent', 'not_friend' or 'too_many' (10 open challenges each).
create function public.challenge_send(friend uuid, metric text, days integer) returns text
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.friendships f where f.accepted_at is not null
      and ((f.requester = auth.uid() and f.addressee = friend) or (f.addressee = auth.uid() and f.requester = friend)))
    or public.is_blocked(auth.uid(), friend) then return 'not_friend'; end if;
  if (select count(*) from public.challenges c where auth.uid() in (c.challenger, c.opponent)
      and (c.start_day is null or c.start_day + c.days > current_date)) >= 10 then return 'too_many'; end if;
  insert into public.challenges (challenger, opponent, metric, days) values (auth.uid(), friend, metric, days);
  return 'sent';
end $$;

-- The opponent accepts (it starts today) or declines (it is removed).
create function public.challenge_respond(challenge uuid, accept boolean) returns void
language sql volatile security definer set search_path = '' as $$
  update public.challenges set start_day = current_date where accept and id = challenge and opponent = auth.uid() and start_day is null;
  delete from public.challenges where not accept and id = challenge and opponent = auth.uid() and start_day is null;
$$;

-- The challenger withdraws one that was not accepted yet, or either side clears a finished one.
create function public.challenge_remove(challenge uuid) returns void
language sql volatile security definer set search_path = '' as $$
  delete from public.challenges c where c.id = challenge and (
    (c.challenger = auth.uid() and c.start_day is null)
    or (auth.uid() in (c.challenger, c.opponent) and c.start_day + c.days <= current_date));
$$;

-- My challenges with both scores so far. state: incoming | outgoing | active | finished.
create function public.my_challenges()
returns table (id uuid, metric text, days integer, state text, ends_on date,
  other_id uuid, other_name text, other_avatar jsonb, mine integer, theirs integer)
language sql stable security definer set search_path = '' as $$
  select c.id, c.metric, c.days,
    case when c.start_day is null then case when c.opponent = auth.uid() then 'incoming' else 'outgoing' end
      when c.start_day + c.days > current_date then 'active' else 'finished' end,
    c.start_day + c.days,
    p.id, p.full_name, p.avatar,
    case when c.start_day is null then 0 else public.gain(auth.uid(), c.metric, c.start_day, least(c.start_day + c.days, current_date + 1)) end,
    case when c.start_day is null then 0 else public.gain(p.id, c.metric, c.start_day, least(c.start_day + c.days, current_date + 1)) end
  from public.challenges c
  join public.profiles p on p.id = case when c.challenger = auth.uid() then c.opponent else c.challenger end
  where auth.uid() in (c.challenger, c.opponent)
  order by c.start_day is not null, c.start_day + c.days <= current_date, c.created_at desc;
$$;

revoke execute on function public.challenge_send(uuid, text, integer), public.challenge_respond(uuid, boolean),
  public.challenge_remove(uuid), public.my_challenges() from public, anon;
grant execute on function public.challenge_send(uuid, text, integer), public.challenge_respond(uuid, boolean),
  public.challenge_remove(uuid), public.my_challenges() to authenticated;
