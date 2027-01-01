-- MEDQUEST study rooms: a room closes when its host leaves or goes quiet, and a host can make a room global (listed for anyone).
-- Apply after 0016 and 0036. Rollback: supabase/rollback/0039_room_close_global.sql.
-- Closing: the host leaving, or not seen for 2 minutes (closed the app or the tab), ends the room for everyone. The host's
-- half-done special timer keeps its minutes (timer_save). Before this the oldest member became host.
-- Global: is_public rooms (always open to anyone, never friends only) show in open_rooms() while they have a seat free.
alter table public.study_rooms add column is_public boolean not null default false;

create function public.room_close(r uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare h uuid;
begin
  select host into h from public.study_rooms where id = r;
  if h is null then return; end if;
  perform public.timer_save(r, h);
  delete from public.study_rooms where id = r; -- members and invitations go with it
end $$;
revoke execute on function public.room_close(uuid) from public, anon, authenticated;

create or replace function public.room_leave() returns void
language plpgsql volatile security definer set search_path = '' as $$
declare r uuid;
begin
  select room_id into r from public.room_members where user_id = auth.uid();
  if r is null then return; end if;
  if exists (select 1 from public.study_rooms where id = r and host = auth.uid()) then
    perform public.room_close(r);
  else
    delete from public.room_members where user_id = auth.uid();
  end if;
end $$;

create or replace function public.room_sweep(r uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  delete from public.room_members where room_id = r and last_seen < now() - interval '2 minutes';
  if exists (select 1 from public.study_rooms s where s.id = r
    and not exists (select 1 from public.room_members x where x.room_id = r and x.user_id = s.host)) then
    perform public.room_close(r);
  end if;
end $$;
revoke execute on function public.room_sweep(uuid) from public, anon, authenticated;

-- Host only: list the room for everyone (or take it off the list and back to friends only).
create function public.room_public(listed boolean) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.study_rooms set is_public = listed, friends_only = case when listed then false else true end where host = auth.uid();
end $$;
revoke execute on function public.room_public(boolean) from public, anon;
grant execute on function public.room_public(boolean) to authenticated;

-- Global rooms with a free seat, newest first. Closes rooms whose host went quiet first. A student never sees a room with
-- someone they blocked or who blocked them.
create function public.open_rooms()
returns table (code integer, name text, host_name text, theme text, players bigint, focusing boolean)
language plpgsql volatile security definer set search_path = '' as $$
declare r uuid;
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  for r in select s.id from public.study_rooms s where s.is_public loop perform public.room_sweep(r); end loop;
  return query
    select s.code, s.name, p.full_name, s.theme, (select count(*) from public.room_members m where m.room_id = s.id),
      s.timer_start is not null and s.timer_paused is null
    from public.study_rooms s join public.profiles p on p.id = s.host
    where s.is_public
      and (select count(*) from public.room_members m where m.room_id = s.id) < 4
      and not exists (select 1 from public.room_members m where m.room_id = s.id and public.is_blocked(auth.uid(), m.user_id))
    order by s.created_at desc limit 30;
end $$;
revoke execute on function public.open_rooms() from public, anon;
grant execute on function public.open_rooms() to authenticated;

-- my_room says whether the room is global, so the host sees the switch.
drop function public.my_room();
create function public.my_room()
returns table (code integer, name text, friends_only boolean, theme text, i_am_host boolean, focus_minutes integer,
  break_minutes integer, rounds integer, timer_start timestamptz, timer_paused timestamptz, server_now timestamptz,
  timer_kind text, timer_done integer, timer_expires timestamptz, is_public boolean)
language sql stable security definer set search_path = '' as $$
  select s.code, s.name, s.friends_only, s.theme, s.host = auth.uid(), s.focus_minutes, s.break_minutes, s.rounds,
    s.timer_start, s.timer_paused, now(), s.timer_kind, s.timer_done, s.timer_expires, s.is_public
  from public.room_members m join public.study_rooms s on s.id = m.room_id
  where m.user_id = auth.uid();
$$;
revoke execute on function public.my_room() from public, anon;
grant execute on function public.my_room() to authenticated;
