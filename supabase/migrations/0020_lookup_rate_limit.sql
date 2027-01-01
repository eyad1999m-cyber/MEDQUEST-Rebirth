-- MEDQUEST security: stop walking through Player IDs. Each student may look up at most 30 IDs per 10 minutes.
-- Apply after 0019. Rollback: supabase/rollback/0020_lookup_rate_limit.sql. NOT applied yet (needs owner OK).
-- room_join (4-digit codes) needs the same limit; it lives in 0016, so add it in the Study Rooms branch with rate_ok().
create table public.rate_log (
  user_id uuid not null references public.profiles (id) on delete cascade,
  action text not null,
  at timestamptz not null default now()
);
create index rate_log_lookup on public.rate_log (user_id, action, at desc);
alter table public.rate_log enable row level security;
revoke all on public.rate_log from public, anon, authenticated;

-- True and logs the call while under the limit; false (nothing logged) when over.
create function public.rate_ok(act text, max_calls integer, secs integer) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
begin
  if auth.uid() is null then return false; end if;
  delete from public.rate_log where user_id = auth.uid() and at < now() - interval '1 day';
  if (select count(*) from public.rate_log where user_id = auth.uid() and action = act
      and at > now() - make_interval(secs => secs)) >= max_calls then return false; end if;
  insert into public.rate_log (user_id, action) values (auth.uid(), act);
  return true;
end $$;
revoke execute on function public.rate_ok(text, integer, integer) from public, anon, authenticated;

-- 0006's friend_lookup, now volatile and limited. Over the limit returns no rows, like an unknown ID.
create or replace function public.friend_lookup(code bigint)
returns table (id uuid, student_no bigint, full_name text, gender text, avatar jsonb, academic_year smallint,
  university text, specialization text, member_since timestamptz, state text)
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.rate_ok('lookup', 30, 600) then return; end if;
  return query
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
end $$;
