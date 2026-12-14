-- Reverts supabase/migrations/0005_friend_cards.sql: back to 0004's friends() and no lookup.
drop function if exists public.friend_lookup(bigint), public.friends();
drop function if exists public.friend_card(public.profiles);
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

revoke execute on function public.friends() from public, anon;
grant execute on function public.friends() to authenticated;
