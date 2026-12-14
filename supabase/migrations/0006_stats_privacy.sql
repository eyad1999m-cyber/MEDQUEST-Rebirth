-- MEDQUEST Social Hub S1: each student's numbers saved online, privacy choices and blocking.
-- Apply after 0005_friend_cards.sql, in one transaction. Rollback: supabase/rollback/0006_stats_privacy.sql.
-- Numbers are counted in the browser and sent as-is, so they are fine for friends and leaderboards
-- but must not pay real rewards.

-- One row per student per day with running totals as of that day. A period's value is the newest
-- total minus the total on the day before the period (leaderboards in S3).
create table public.player_daily (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  day date not null,
  xp integer not null default 0 check (xp between 0 and 100000000),
  level integer not null default 1 check (level between 1 and 100000),
  study_minutes integer not null default 0 check (study_minutes between 0 and 10000000),
  questions integer not null default 0 check (questions between 0 and 10000000),
  correct integer not null default 0 check (correct between 0 and 10000000 and correct <= questions),
  bosses integer not null default 0 check (bosses between 0 and 1000000),
  streak integer not null default 0 check (streak between 0 and 100000),
  updated_at timestamptz not null default now(),
  primary key (user_id, day),
  -- A browser clock can be off by a day either way; nothing further.
  check (day between (now() at time zone 'utc')::date - 2 and (now() at time zone 'utc')::date + 2)
);
create trigger touch before insert or update on public.player_daily for each row execute function public.touch();
alter table public.player_daily enable row level security;
revoke all on public.player_daily from anon, authenticated;
grant select, insert, update (day, xp, level, study_minutes, questions, correct, bosses, streak) on public.player_daily to authenticated;
create policy "read own daily" on public.player_daily for select to authenticated using ((select auth.uid()) = user_id);
create policy "add own daily" on public.player_daily for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "edit own daily" on public.player_daily for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Who may see what. me = only me, friends, everyone.
alter table public.profiles
  add column show_stats text not null default 'friends' check (show_stats in ('me', 'friends', 'everyone')),
  add column show_battles text not null default 'friends' check (show_battles in ('me', 'friends', 'everyone')),
  add column show_activity text not null default 'friends' check (show_activity in ('me', 'friends')),
  add column show_online text not null default 'friends' check (show_online in ('me', 'friends')),
  add column allow_requests boolean not null default true,
  add column last_active timestamptz;
grant update (show_stats, show_battles, show_activity, show_online, allow_requests, last_active) on public.profiles to authenticated;

-- Blocking: one row per block. Blocked students cannot find or request each other, and any friendship ends.
create table public.blocks (
  blocker uuid not null references public.profiles (id) on delete cascade,
  blocked uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);
alter table public.blocks enable row level security;
revoke all on public.blocks from anon, authenticated;

create function public.is_blocked(a uuid, b uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from public.blocks where (blocker = a and blocked = b) or (blocker = b and blocked = a));
$$;
revoke execute on function public.is_blocked(uuid, uuid) from public, anon, authenticated;

create function public.block_student(other uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.friendships
    where (requester = auth.uid() and addressee = other) or (requester = other and addressee = auth.uid());
  insert into public.blocks (blocker, blocked) values (auth.uid(), other) on conflict do nothing;
$$;
create function public.unblock_student(other uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.blocks where blocker = auth.uid() and blocked = other;
$$;
-- The students I blocked, with the card fields I may already know.
create function public.blocked_students()
returns table (id uuid, student_no bigint, full_name text, since timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.id, p.student_no, p.full_name, b.created_at from public.blocks b
    join public.profiles p on p.id = b.blocked where b.blocker = auth.uid() order by b.created_at desc;
$$;

-- 0004's request, now refusing blocked pairs and students who turned requests off.
-- Returns sent | accepted | exists | not_found | self | limit | closed.
create or replace function public.friend_request(code bigint) returns text
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  them uuid;
  open boolean;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select id, allow_requests into them, open from public.profiles where student_no = code and full_name is not null;
  if them is null or public.is_blocked(me, them) then return 'not_found'; end if;
  if them = me then return 'self'; end if;
  update public.friendships set accepted_at = now()
    where requester = them and addressee = me and accepted_at is null;
  if found then return 'accepted'; end if;
  if exists (select 1 from public.friendships
    where least(requester, addressee) = least(me, them) and greatest(requester, addressee) = greatest(me, them))
    then return 'exists'; end if;
  if not open then return 'closed'; end if;
  if (select count(*) from public.friendships where requester = me and accepted_at is null) >= 20 then return 'limit'; end if;
  insert into public.friendships (requester, addressee) values (me, them);
  return 'sent';
end $$;

-- 0005's lookup, now hiding blocked pairs both ways.
create or replace function public.friend_lookup(code bigint)
returns table (id uuid, student_no bigint, full_name text, gender text, avatar jsonb, academic_year smallint,
  university text, specialization text, member_since timestamptz, state text)
language sql stable security definer set search_path = '' as $$
  select c.*,
    case when p.id = auth.uid() then 'self'
      when f.accepted_at is not null then 'friend'
      when f.requester = auth.uid() then 'outgoing'
      when f.addressee = auth.uid() then 'incoming'
      else 'none' end
  from public.profiles p
  cross join lateral public.friend_card(p) c
  left join public.friendships f on (f.requester, f.addressee) in ((auth.uid(), p.id), (p.id, auth.uid()))
  where p.student_no = code and p.full_name is not null and auth.uid() is not null
    and not public.is_blocked(auth.uid(), p.id);
$$;

revoke execute on function public.block_student(uuid), public.unblock_student(uuid), public.blocked_students() from public, anon;
grant execute on function public.block_student(uuid), public.unblock_student(uuid), public.blocked_students() to authenticated;
