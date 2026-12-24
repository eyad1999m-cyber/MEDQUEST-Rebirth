-- Back to: the oldest member becomes host when the host leaves or goes quiet. Open rooms close first would be lost, so make them friends only.
update public.study_rooms set friends_only = true where is_public;
drop function public.open_rooms();
drop function public.room_public(boolean);
drop function public.my_room();
create function public.my_room()
returns table (code integer, name text, friends_only boolean, theme text, i_am_host boolean, focus_minutes integer,
  break_minutes integer, rounds integer, timer_start timestamptz, timer_paused timestamptz, server_now timestamptz,
  timer_kind text, timer_done integer, timer_expires timestamptz)
language sql stable security definer set search_path = '' as $$
  select s.code, s.name, s.friends_only, s.theme, s.host = auth.uid(), s.focus_minutes, s.break_minutes, s.rounds,
    s.timer_start, s.timer_paused, now(), s.timer_kind, s.timer_done, s.timer_expires
  from public.room_members m join public.study_rooms s on s.id = m.room_id
  where m.user_id = auth.uid();
$$;
revoke execute on function public.my_room() from public, anon;
grant execute on function public.my_room() to authenticated;
create or replace function public.room_leave() returns void
language plpgsql volatile security definer set search_path = '' as $$
declare r uuid;
begin
  select room_id into r from public.room_members where user_id = auth.uid();
  if r is null then return; end if;
  perform public.timer_save(r, auth.uid());
  delete from public.room_members where user_id = auth.uid();
  update public.study_rooms s set host = m.user_id
    from (select user_id from public.room_members where room_id = r order by joined_at limit 1) m
    where s.id = r and s.host = auth.uid();
  delete from public.study_rooms s where s.id = r and not exists (select 1 from public.room_members where room_id = r);
end $$;
create or replace function public.room_sweep(r uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  delete from public.room_members where room_id = r and last_seen < now() - interval '2 minutes';
  update public.study_rooms s set host = m.user_id
    from (select user_id from public.room_members where room_id = r order by joined_at limit 1) m
    where s.id = r and not exists (select 1 from public.room_members x where x.room_id = r and x.user_id = s.host);
  delete from public.study_rooms s where s.id = r and not exists (select 1 from public.room_members where room_id = r);
end $$;
drop function public.room_close(uuid);
alter table public.study_rooms drop column is_public;
