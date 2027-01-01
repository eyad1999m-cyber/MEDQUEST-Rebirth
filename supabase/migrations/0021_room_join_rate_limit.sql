-- MEDQUEST security: study room codes are 4 digits, so limit guessing to 20 joins per 10 minutes per student.
-- Apply after 0020 (rate_ok) and 0016/0019 (study rooms). Rollback: supabase/rollback/0021_room_join_rate_limit.sql. NOT applied.
create or replace function public.room_join(room_code integer) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare s public.study_rooms;
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  if not public.rate_ok('room_join', 20, 600) then return 'not_found'; end if;
  select * into s from public.study_rooms where code = room_code for update;
  if s.id is null then return 'not_found'; end if;
  if exists (select 1 from public.room_members where room_id = s.id and user_id = auth.uid()) then return 'already'; end if;
  if exists (select 1 from public.room_members m where m.room_id = s.id and public.is_blocked(auth.uid(), m.user_id)) then
    return 'not_found'; end if;
  if s.friends_only and not public.are_friends(auth.uid(), s.host)
    and not exists (select 1 from public.room_invites where room_id = s.id and user_id = auth.uid()) then
    return 'friends_only'; end if;
  perform public.room_sweep(s.id);
  if not exists (select 1 from public.study_rooms where id = s.id) then return 'not_found'; end if;
  if (select count(*) from public.room_members where room_id = s.id) >= 4 then return 'full'; end if;
  perform public.room_leave();
  insert into public.room_members (room_id, user_id) values (s.id, auth.uid());
  delete from public.room_invites where room_id = s.id and user_id = auth.uid();
  return 'joined';
end $$;

