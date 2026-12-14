-- MEDQUEST Social Hub S6 (R1): study rooms for up to 4 students with one shared Pomodoro timer.
-- Apply after 0015_challenges.sql. Rollback: supabase/rollback/0016_study_rooms.sql.
-- A student is in at most one room. Seats of members not seen for 2 minutes are freed, so a closed tab
-- never blocks a seat. The 4-seat limit is checked with the room row locked, so two joins at once cannot
-- both take the last seat. The timer is stored as a start time, so every device shows the same clock.
create table public.study_rooms (
  id uuid primary key default gen_random_uuid(),
  code integer not null unique check (code between 1000 and 9999),
  name text not null check (length(btrim(name)) between 1 and 40),
  host uuid not null references public.profiles (id) on delete cascade,
  friends_only boolean not null default true, -- true: only the host's friends or invited students may join
  theme text not null default 'night' check (theme in ('night', 'cafe', 'rooftop', 'lab')), -- the host picks it
  focus_minutes integer not null default 50 check (focus_minutes between 5 and 120),
  break_minutes integer not null default 10 check (break_minutes between 1 and 60),
  rounds integer not null default 4 check (rounds between 1 and 12),
  timer_start timestamptz, -- null: timer stopped. Pauses push it forward on resume.
  timer_paused timestamptz, -- set while paused
  created_at timestamptz not null default now()
);
create table public.room_members (
  room_id uuid not null references public.study_rooms (id) on delete cascade,
  user_id uuid not null unique references public.profiles (id) on delete cascade, -- one room each
  status text not null default 'focus' check (status in ('focus', 'break')),
  -- Desk items the student placed (bought in the app, 2 at most). shortcut: purchases live on the device, so
  -- the server only checks the item names; check ownership here once the wallet moves to the server.
  items text[] not null default '{}' check (cardinality(items) <= 2 and items <@ array['laptop-basic','tablet-basic','books-basic','headphones-basic','lamp-basic','laptop-premium','tablet-premium','books-premium','headphones-premium','lamp-premium']),
  joined_at timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  primary key (room_id, user_id)
);
create table public.room_invites (
  room_id uuid not null references public.study_rooms (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  invited_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (room_id, user_id)
);
create index room_invites_user on public.room_invites (user_id);
alter table public.study_rooms enable row level security;
alter table public.room_members enable row level security;
alter table public.room_invites enable row level security;
revoke all on public.study_rooms, public.room_members, public.room_invites from public, anon, authenticated;

create function public.are_friends(a uuid, b uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from public.friendships f where f.accepted_at is not null
    and ((f.requester = a and f.addressee = b) or (f.requester = b and f.addressee = a)));
$$;
revoke execute on function public.are_friends(uuid, uuid) from public, anon, authenticated;

-- Remove me from my room. The oldest remaining member becomes host; an empty room is deleted.
create function public.room_leave() returns void
language plpgsql volatile security definer set search_path = '' as $$
declare r uuid;
begin
  delete from public.room_members where user_id = auth.uid() returning room_id into r;
  if r is null then return; end if;
  update public.study_rooms s set host = m.user_id
    from (select user_id from public.room_members where room_id = r order by joined_at limit 1) m
    where s.id = r and s.host = auth.uid();
  delete from public.study_rooms s where s.id = r and not exists (select 1 from public.room_members where room_id = r);
end $$;

-- Free the seats of members not seen for 2 minutes (and pass the host on or delete empty rooms).
create function public.room_sweep(r uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  delete from public.room_members where room_id = r and last_seen < now() - interval '2 minutes';
  update public.study_rooms s set host = m.user_id
    from (select user_id from public.room_members where room_id = r order by joined_at limit 1) m
    where s.id = r and not exists (select 1 from public.room_members x where x.room_id = r and x.user_id = s.host);
  delete from public.study_rooms s where s.id = r and not exists (select 1 from public.room_members where room_id = r);
end $$;
revoke execute on function public.room_sweep(uuid) from public, anon, authenticated;

-- Open a new room as host (leaving any room I am in). Returns its 4-digit code.
create function public.room_create(room_name text, friends_only boolean) returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare r uuid; c integer;
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  perform public.room_leave();
  loop
    c := 1000 + floor(random() * 9000)::integer;
    exit when not exists (select 1 from public.study_rooms where code = c);
  end loop;
  insert into public.study_rooms (code, name, host, friends_only) values (c, btrim(room_name), auth.uid(), friends_only)
    returning id into r;
  insert into public.room_members (room_id, user_id) values (r, auth.uid());
  return c;
end $$;

-- Join by code (also how an invitation is accepted). Returns 'joined', 'already', 'not_found',
-- 'friends_only' or 'full'. Leaves my old room only when the join succeeds.
create function public.room_join(room_code integer) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare s public.study_rooms;
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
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

-- Any member invites one of their friends. Returns 'sent', 'already', 'full' or 'not_friend'.
create function public.room_invite(friend uuid) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare r uuid;
begin
  select room_id into r from public.room_members where user_id = auth.uid();
  if r is null then raise exception 'not in a room'; end if;
  if not public.are_friends(auth.uid(), friend) or public.is_blocked(auth.uid(), friend) then return 'not_friend'; end if;
  if exists (select 1 from public.room_members where room_id = r and user_id = friend) then return 'already'; end if;
  if (select count(*) from public.room_members where room_id = r) >= 4 then return 'full'; end if;
  insert into public.room_invites (room_id, user_id, invited_by) values (r, friend, auth.uid())
    on conflict (room_id, user_id) do update set invited_by = excluded.invited_by, created_at = now();
  return 'sent';
end $$;

-- Invitations to rooms that still exist, newest first, for the bell (1 day old at most).
create function public.my_room_invites()
returns table (code integer, room_name text, invited_by text, players bigint, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select s.code, s.name, p.full_name, (select count(*) from public.room_members m where m.room_id = s.id), i.created_at
  from public.room_invites i
  join public.study_rooms s on s.id = i.room_id
  join public.profiles p on p.id = i.invited_by
  where i.user_id = auth.uid() and i.created_at > now() - interval '1 day'
  order by i.created_at desc;
$$;

create function public.room_decline(room_code integer) returns void
language sql volatile security definer set search_path = '' as $$
  delete from public.room_invites i using public.study_rooms s
  where i.room_id = s.id and s.code = room_code and i.user_id = auth.uid();
$$;

-- Called every ~30 s while the room is open: keeps my seat, sets my chip (focus or break) and desk items,
-- and frees seats of members who left without leaving.
create function public.room_heartbeat(my_status text, my_items text[] default null) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare r uuid;
begin
  update public.room_members set last_seen = now(), status = my_status, items = coalesce(my_items, items)
    where user_id = auth.uid() returning room_id into r;
  if r is not null then perform public.room_sweep(r); end if;
end $$;

-- Host only: 'start' (from round 1), 'pause', 'resume' or 'stop'. Optionally new lengths when starting.
create function public.room_timer(action text, focus integer default null, rest integer default null, total integer default null)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare s public.study_rooms;
begin
  select r.* into s from public.study_rooms r join public.room_members m on m.room_id = r.id
    where m.user_id = auth.uid() and r.host = auth.uid() for update of r;
  if s.id is null then raise exception 'host only'; end if;
  if action = 'start' then
    update public.study_rooms set timer_start = now(), timer_paused = null,
      focus_minutes = coalesce(focus, focus_minutes), break_minutes = coalesce(rest, break_minutes),
      rounds = coalesce(total, rounds) where id = s.id;
  elsif action = 'pause' then
    update public.study_rooms set timer_paused = now() where id = s.id and timer_start is not null and timer_paused is null;
  elsif action = 'resume' then
    update public.study_rooms set timer_start = timer_start + (now() - timer_paused), timer_paused = null
      where id = s.id and timer_paused is not null;
  elsif action = 'stop' then
    update public.study_rooms set timer_start = null, timer_paused = null where id = s.id;
  else raise exception 'unknown action'; end if;
end $$;

-- Host only: the room's look.
create function public.room_theme(new_theme text) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.study_rooms set theme = new_theme where host = auth.uid()
    and id = (select room_id from public.room_members where user_id = auth.uid());
  if not found then raise exception 'host only'; end if;
end $$;

-- The room I am in (no row when none). server_now lets the app correct its own clock.
create function public.my_room()
returns table (code integer, name text, friends_only boolean, theme text, i_am_host boolean, focus_minutes integer,
  break_minutes integer, rounds integer, timer_start timestamptz, timer_paused timestamptz, server_now timestamptz)
language sql stable security definer set search_path = '' as $$
  select s.code, s.name, s.friends_only, s.theme, s.host = auth.uid(), s.focus_minutes, s.break_minutes, s.rounds,
    s.timer_start, s.timer_paused, now()
  from public.room_members m join public.study_rooms s on s.id = m.room_id
  where m.user_id = auth.uid();
$$;

-- People in my room, host first. Level and today's study minutes follow each student's show_stats.
create function public.room_people()
returns table (id uuid, student_no bigint, full_name text, avatar jsonb, host boolean, me boolean, status text, items text[],
  online boolean, level integer, today_minutes integer)
language sql stable security definer set search_path = '' as $$
  select p.id, p.student_no, p.full_name, p.avatar, s.host = p.id, p.id = auth.uid(), m.status, m.items,
    m.last_seen > now() - interval '2 minutes',
    case when st.ok then d.level end,
    case when st.ok then coalesce(d.study_minutes, 0) - coalesce(y.study_minutes, 0) end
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

revoke execute on function public.room_leave(), public.room_create(text, boolean), public.room_join(integer),
  public.room_invite(uuid), public.my_room_invites(), public.room_decline(integer), public.room_heartbeat(text, text[]), public.room_theme(text),
  public.room_timer(text, integer, integer, integer), public.my_room(), public.room_people() from public, anon;
grant execute on function public.room_leave(), public.room_create(text, boolean), public.room_join(integer),
  public.room_invite(uuid), public.my_room_invites(), public.room_decline(integer), public.room_heartbeat(text, text[]), public.room_theme(text),
  public.room_timer(text, integer, integer, integer), public.my_room(), public.room_people() to authenticated;
