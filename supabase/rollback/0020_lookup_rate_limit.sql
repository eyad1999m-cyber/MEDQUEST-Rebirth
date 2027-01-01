-- Restores 0006's friend_lookup, then drops the limiter.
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
drop function public.rate_ok(text, integer, integer);
drop table public.rate_log;
