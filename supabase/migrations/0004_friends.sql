-- MEDQUEST Friends, phases F1+F2: friend requests by Player ID (MQ-000123) and a friends list.
-- Apply after 0003_admin_flag.sql. Rollback: supabase/rollback/0004_friends.sql.
-- profiles stays own-row only; students reach each other solely through the functions below,
-- which return just the card fields a friend may see.

-- One row per pair. accepted_at null = pending request from requester to addressee.
create table public.friendships (
  requester uuid not null references public.profiles (id) on delete cascade,
  addressee uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  primary key (requester, addressee),
  check (requester <> addressee)
);
-- A and B can be linked once, whoever asked first.
create unique index friendships_pair on public.friendships (least(requester, addressee), greatest(requester, addressee));
create index friendships_addressee on public.friendships (addressee);

-- No policies and no grants: the table is reachable only through the security definer functions.
alter table public.friendships enable row level security;
revoke all on public.friendships from anon, authenticated;

-- Send a request to a Player ID. If they already asked me, this accepts it instead.
-- Returns sent | accepted | exists | not_found | self | limit.
create function public.friend_request(code bigint) returns text
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  them uuid;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  -- Only students who finished their card can be found.
  select id into them from public.profiles where student_no = code and full_name is not null;
  if them is null then return 'not_found'; end if;
  if them = me then return 'self'; end if;
  update public.friendships set accepted_at = now()
    where requester = them and addressee = me and accepted_at is null;
  if found then return 'accepted'; end if;
  if exists (select 1 from public.friendships
    where least(requester, addressee) = least(me, them) and greatest(requester, addressee) = greatest(me, them))
    then return 'exists'; end if;
  -- Caps request spam and walking through Player IDs.
  if (select count(*) from public.friendships where requester = me and accepted_at is null) >= 20 then return 'limit'; end if;
  insert into public.friendships (requester, addressee) values (me, them);
  return 'sent';
end $$;

-- Accept a request someone sent me.
create function public.friend_accept(other uuid) returns void
language sql security definer set search_path = '' as $$
  update public.friendships set accepted_at = now()
    where requester = other and addressee = auth.uid() and accepted_at is null;
$$;

-- Decline an incoming request, cancel my outgoing one, or unfriend: all remove the pair's row.
create function public.friend_remove(other uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.friendships
    where (requester = auth.uid() and addressee = other) or (requester = other and addressee = auth.uid());
$$;

-- My friends and requests. state: friend | incoming | outgoing.
-- Name, avatar and card fields are shown for friends and for people who asked me; a request I sent
-- shows only the Player ID until it is accepted, so IDs cannot be used to look up strangers.
create function public.friends()
returns table (id uuid, student_no bigint, full_name text, avatar jsonb, academic_year smallint,
  university text, state text, since timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.id, p.student_no,
    case when s.visible then p.full_name end,
    case when s.visible then p.avatar end,
    case when s.visible then p.academic_year end,
    case when s.visible then p.university end,
    s.state, coalesce(f.accepted_at, f.created_at)
  from public.friendships f
  join public.profiles p on p.id = case when f.requester = auth.uid() then f.addressee else f.requester end
  cross join lateral (select
    case when f.accepted_at is not null then 'friend' when f.requester = auth.uid() then 'outgoing' else 'incoming' end as state,
    f.accepted_at is not null or f.addressee = auth.uid() as visible) s
  where auth.uid() in (f.requester, f.addressee)
  order by s.state = 'incoming' desc, s.state = 'friend' desc, 8 desc;
$$;

revoke execute on function public.friend_request(bigint), public.friend_accept(uuid), public.friend_remove(uuid), public.friends()
  from public, anon;
grant execute on function public.friend_request(bigint), public.friend_accept(uuid), public.friend_remove(uuid), public.friends()
  to authenticated;
