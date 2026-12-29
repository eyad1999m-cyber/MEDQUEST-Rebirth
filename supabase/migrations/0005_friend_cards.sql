-- MEDQUEST Friends: look up a Player ID before sending a request, and open a friend's student card.
-- Apply after 0004_friends.sql, in one transaction (it drops and recreates friends()). Rollback: supabase/rollback/0005_friend_cards.sql.
-- Owner's call (2026-12-14): any signed-in student may see the card behind a Player ID (name, year,
-- university, specialization, doctor), so requests sent now show the name too. Email and admin stay hidden.

-- The card fields another student may see; shared by friends() and friend_lookup().
create function public.friend_card(p public.profiles)
returns table (id uuid, student_no bigint, full_name text, gender text, avatar jsonb, academic_year smallint,
  university text, specialization text, member_since timestamptz)
language sql stable set search_path = '' as $$
  select p.id, p.student_no, p.full_name, p.gender, p.avatar, p.academic_year, p.university, p.specialization, p.created_at;
$$;
revoke execute on function public.friend_card(public.profiles) from public, anon, authenticated;

drop function public.friends();
create function public.friends()
returns table (id uuid, student_no bigint, full_name text, gender text, avatar jsonb, academic_year smallint,
  university text, specialization text, member_since timestamptz, state text, since timestamptz)
language sql stable security definer set search_path = '' as $$
  select c.*, s.state, coalesce(f.accepted_at, f.created_at)
  from public.friendships f
  join public.profiles p on p.id = case when f.requester = auth.uid() then f.addressee else f.requester end
  cross join lateral public.friend_card(p) c
  cross join lateral (select case when f.accepted_at is not null then 'friend'
    when f.requester = auth.uid() then 'outgoing' else 'incoming' end as state) s
  where auth.uid() in (f.requester, f.addressee)
  order by s.state = 'incoming' desc, s.state = 'friend' desc, 11 desc;
$$;

-- The card behind a Player ID and where I stand with them: self | friend | incoming | outgoing | none.
-- No row when no student finished a card with that ID.
create function public.friend_lookup(code bigint)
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
  where p.student_no = code and p.full_name is not null and auth.uid() is not null;
$$;

revoke execute on function public.friends(), public.friend_lookup(bigint) from public, anon;
grant execute on function public.friends(), public.friend_lookup(bigint) to authenticated;
