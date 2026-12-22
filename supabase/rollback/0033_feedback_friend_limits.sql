-- Undoes 0033: the friend_request from before, and feedback without the guard.
drop trigger guard on public.feedback;
drop function public.feedback_guard();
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
