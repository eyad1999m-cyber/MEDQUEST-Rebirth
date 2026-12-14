-- Reverts supabase/migrations/0006_stats_privacy.sql. Deletes saved daily stats, privacy choices and blocks.
create or replace function public.friend_request(code bigint) returns text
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
  where p.student_no = code and p.full_name is not null and auth.uid() is not null;
$$;

drop function if exists public.blocked_students(), public.unblock_student(uuid), public.block_student(uuid), public.is_blocked(uuid, uuid);
drop table if exists public.blocks, public.player_daily;
alter table public.profiles drop column if exists show_stats, drop column if exists show_battles, drop column if exists show_activity,
  drop column if exists show_online, drop column if exists allow_requests, drop column if exists last_active;
