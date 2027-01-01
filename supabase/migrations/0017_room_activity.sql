-- MEDQUEST Social Hub S6: show what each student is doing in a study room (reading, solving questions, away...).
-- Apply after 0016_study_rooms.sql. Rollback: supabase/rollback/0017_room_activity.sql.
-- A short label the app sends with the heartbeat; room_people() returns it for everyone in the room.
-- The old two-argument room_heartbeat stays, so an app that does not send an activity keeps working.
alter table public.room_members add column activity text check (activity is null or length(activity) <= 60);

create function public.room_heartbeat(my_status text, my_items text[], my_activity text) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.room_members set activity = nullif(left(btrim(coalesce(my_activity, '')), 60), '') where user_id = auth.uid();
  perform public.room_heartbeat(my_status, my_items);
end $$;
revoke execute on function public.room_heartbeat(text, text[], text) from public, anon;
grant execute on function public.room_heartbeat(text, text[], text) to authenticated;

drop function public.room_people();
create function public.room_people()
returns table (id uuid, student_no bigint, full_name text, avatar jsonb, host boolean, me boolean, status text, items text[],
  online boolean, level integer, today_minutes integer, activity text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.student_no, p.full_name, p.avatar, s.host = p.id, p.id = auth.uid(), m.status, m.items,
    m.last_seen > now() - interval '2 minutes',
    case when st.ok then d.level end,
    case when st.ok then coalesce(d.study_minutes, 0) - coalesce(y.study_minutes, 0) end, m.activity
  from public.room_members me
  join public.study_rooms s on s.id = me.room_id
  join public.room_members m on m.room_id = s.id
  join public.profiles p on p.id = m.user_id
  cross join lateral (select p.id = auth.uid() or p.show_stats = 'everyone'
    or (p.show_stats = 'friends' and public.are_friends(auth.uid(), p.id)) as ok) st
  left join lateral (select * from public.player_daily x where x.user_id = p.id order by x.day desc limit 1) d on true
  left join lateral (select * from public.player_daily x where x.user_id = p.id and x.day < current_date
    order by x.day desc limit 1) y on true
  where me.user_id = auth.uid()
  order by s.host = p.id desc, m.joined_at;
$$;
revoke execute on function public.room_people() from public, anon;
grant execute on function public.room_people() to authenticated;
