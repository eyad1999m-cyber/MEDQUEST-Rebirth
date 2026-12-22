-- MEDQUEST security: feedback cannot be flooded or signed with someone else's student number, and
-- friend_request gets the limit friend_lookup already has, so student numbers cannot be walked through it.
-- Apply after 0029. Safe before or after the site deploy. Rollback: supabase/rollback/0033_feedback_friend_limits.sql.

create function public.feedback_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not public.rate_ok('feedback', 5, 86400) then raise exception 'too many messages today'; end if;
  new.student_no := (select student_no from public.profiles where id = auth.uid());
  return new;
end $$;
revoke execute on function public.feedback_guard() from public, anon, authenticated;
create trigger guard before insert on public.feedback for each row execute function public.feedback_guard();

create or replace function public.friend_request(code bigint) returns text
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  them uuid;
  open boolean;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if not public.rate_ok('friend_request', 30, 600) then return 'limit'; end if;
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
