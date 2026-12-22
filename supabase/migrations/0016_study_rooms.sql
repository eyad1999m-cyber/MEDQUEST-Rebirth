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
  -- Special timer (tree, candle, ...) the host spent from their inventory; null = the plain ring. timer_done counts the
  -- focus minutes of its earlier sessions, so a tree can grow over several sessions toward its goal.
  timer_kind text check (timer_kind in ('tree', 'candle', 'ice', 'potion', 'hourglass', 'fireplace')),
  timer_done integer not null default 0,
  timer_expires timestamptz, -- candle, ice, potion and hourglass vanish if not finished by then (twice their length after the first start)
  created_at timestamptz not null default now()
);
create table public.room_members (
  room_id uuid not null references public.study_rooms (id) on delete cascade,
  user_id uuid not null unique references public.profiles (id) on delete cascade, -- one room each
  status text not null default 'focus' check (status in ('focus', 'break')),
  -- Desk items the student placed (bought in the app): one study item and one lamp, plus the pet they wear (pet-<id>). shortcut: purchases live on the device, so
  -- the server only checks the item names; check ownership here once the wallet moves to the server.
  items text[] not null default '{}' check (cardinality(items) <= 3 and items <@ array['laptop-basic','tablet-basic','books-basic','lamp-basic','laptop-premium','tablet-premium','books-premium','lamp-premium',
    'pet-chick','pet-slime','pet-whitecat','pet-heart','pet-jellyfish','pet-orangecat','pet-dog','pet-owl']),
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
-- Special timers a student owns (they come from daily room drops, never from coins).
create table public.timer_inventory (
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('tree', 'candle', 'ice', 'potion', 'hourglass', 'fireplace')),
  qty integer not null default 0 check (qty >= 0),
  primary key (user_id, kind)
);
-- A special timer stopped half way keeps its minutes here, so the student continues it in another room later.
-- Tree and fireplace keep them for good; the others only until expires (then they vanish).
create table public.timer_progress (
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('tree', 'candle', 'ice', 'potion', 'hourglass', 'fireplace')),
  done integer not null check (done >= 0),
  expires timestamptz,
  primary key (user_id, kind)
);
alter table public.timer_progress enable row level security;
revoke all on public.timer_progress from public, anon, authenticated;
-- Focus minutes in rooms per day, counted by the server from heartbeats. One drop roll a day, after 60 minutes.
create table public.room_minutes (
  user_id uuid not null references public.profiles (id) on delete cascade,
  day date not null default current_date,
  minutes numeric not null default 0,
  rolled boolean not null default false,
  drop_kind text,
  primary key (user_id, day)
);
-- Prizes for finished special timers: written by the server for students who were seated from the start, paid once
-- (the app credits claimed prizes to the wallet, the same way as leaderboard awards).
create table public.room_prizes (
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null,
  started timestamptz not null,
  claimed boolean not null default false,
  primary key (user_id, kind, started)
);
alter table public.room_prizes enable row level security;
revoke all on public.room_prizes from public, anon, authenticated;
alter table public.timer_inventory enable row level security;
alter table public.room_minutes enable row level security;
revoke all on public.timer_inventory, public.room_minutes from public, anon, authenticated;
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

-- Banks the running session of a special timer into the host's saved progress (unless it is finished).
create function public.timer_save(room uuid, host_id uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare s public.study_rooms; ran integer;
begin
  select * into s from public.study_rooms where id = room and host = host_id for update;
  if s.id is null or s.timer_kind is null then return; end if;
  ran := case when s.timer_start is null then 0
    else floor(least(s.focus_minutes, extract(epoch from coalesce(s.timer_paused, now()) - s.timer_start) / 60.0)) end;
  if s.timer_done + ran < public.timer_goal(s.timer_kind) and (s.timer_expires is null or s.timer_expires > now()) then
    insert into public.timer_progress (user_id, kind, done, expires) values (host_id, s.timer_kind, s.timer_done + ran, s.timer_expires)
      on conflict (user_id, kind) do update set done = excluded.done, expires = excluded.expires;
  end if;
  update public.study_rooms set timer_kind = null, timer_done = 0, timer_expires = null, timer_start = null, timer_paused = null where id = s.id;
end $$;
revoke execute on function public.timer_save(uuid, uuid) from public, anon, authenticated;

-- Remove me from my room. The oldest remaining member becomes host; an empty room is deleted.
create function public.room_leave() returns void
language plpgsql volatile security definer set search_path = '' as $$
declare r uuid;
begin
  select room_id into r from public.room_members where user_id = auth.uid();
  if r is null then return; end if;
  -- A host leaving with a special timer half done keeps its minutes for later (until it expires).
  perform public.timer_save(r, auth.uid());
  delete from public.room_members where user_id = auth.uid();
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
create function public.timer_goal(k text) returns integer language sql immutable set search_path = '' as $$
  select case k when 'tree' then 300 when 'fireplace' then 180 when 'hourglass' then 120 when 'candle' then 90 when 'ice' then 90 when 'potion' then 90 end;
$$;
revoke execute on function public.timer_goal(text) from public, anon, authenticated;

-- Days in a row (ending today or yesterday) on which I reached the 60 room minutes of the daily drop.
create function public.room_streak(uid uuid) returns integer
language plpgsql stable security definer set search_path = '' as $$
declare d date := current_date; n integer := 0;
begin
  if not exists (select 1 from public.room_minutes where user_id = uid and day = d and rolled) then d := d - 1; end if;
  while exists (select 1 from public.room_minutes where user_id = uid and day = d and rolled) loop n := n + 1; d := d - 1; end loop;
  return n;
end $$;
-- Study minutes over the last 7 days, from the running daily totals the app syncs (player_daily).
create function public.week_minutes(uid uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select greatest(0, coalesce((select study_minutes from public.player_daily where user_id = uid and day <= current_date order by day desc limit 1), 0)
    - coalesce((select study_minutes from public.player_daily where user_id = uid and day <= current_date - 7 order by day desc limit 1), 0));
$$;
-- Chance of today's drop: 5% + 5% per student in the room, +2% per streak day (max +10%), +1% per 5 study hours this week (max +10%), at most 60%.
create function public.drop_chance(uid uuid, students integer) returns numeric
language sql stable security definer set search_path = '' as $$
  select least(0.60, 0.05 + 0.05 * students + least(0.10, 0.02 * public.room_streak(uid)) + least(0.10, floor(public.week_minutes(uid) / 300.0) * 0.01));
$$;
revoke execute on function public.room_streak(uuid), public.week_minutes(uuid), public.drop_chance(uuid, integer) from public, anon, authenticated;

create function public.room_heartbeat(my_status text, my_items text[] default null) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare r uuid; seen timestamptz; running boolean; n integer; m public.room_minutes; k text; w numeric; s public.study_rooms; joined timestamptz;
begin
  select last_seen, joined_at into seen, joined from public.room_members where user_id = auth.uid();
  update public.room_members set last_seen = now(), status = my_status, items = coalesce(my_items, items)
    where user_id = auth.uid() returning room_id into r;
  if r is null then return; end if;
  perform public.room_sweep(r);
  select * into s from public.study_rooms where id = r;
  if s.id is null then return; end if;
  -- The timer runs until its last round ends (the start time stays set after that).
  running := s.timer_start is not null and s.timer_paused is null
    and now() < s.timer_start + make_interval(mins => s.rounds * s.focus_minutes + (s.rounds - 1) * s.break_minutes);
  -- A finished special timer pays everyone who was seated from its start and is focusing now.
  if my_status = 'focus' and s.timer_kind is not null and s.timer_start is not null and s.timer_paused is null
    and now() >= s.timer_start + make_interval(mins => s.focus_minutes)
    and s.timer_done + s.focus_minutes >= public.timer_goal(s.timer_kind) and joined <= s.timer_start then
    insert into public.room_prizes (user_id, kind, started) values (auth.uid(), s.timer_kind, s.timer_start) on conflict do nothing;
  end if;
  -- Credit the seconds since the last heartbeat (at most 45), so calling this in a loop earns nothing extra.
  if my_status = 'focus' and running then
    insert into public.room_minutes (user_id) values (auth.uid()) on conflict do nothing;
    update public.room_minutes set minutes = minutes + least(extract(epoch from now() - seen), 45) / 60.0
      where user_id = auth.uid() and day = current_date returning * into m;
    if m.minutes >= 60 and not m.rolled then
      select count(*) into n from public.room_members where room_id = r;
      k := null;
      if random() < public.drop_chance(auth.uid(), n) then
        -- weights: tree only with 4 students, fireplace with 3 or more
        w := random() * (30 + 25 + 20 + 15 + case when n >= 3 then 7 else 0 end + case when n = 4 then 3 else 0 end);
        k := case when w < 30 then 'ice' when w < 55 then 'potion' when w < 75 then 'candle' when w < 90 then 'hourglass'
          when n >= 3 and w < 97 then 'fireplace' else case when n = 4 then 'tree' else 'ice' end end;
        insert into public.timer_inventory (user_id, kind, qty) values (auth.uid(), k, 1)
          on conflict (user_id, kind) do update set qty = public.timer_inventory.qty + 1;
      end if;
      update public.room_minutes set rolled = true, drop_kind = k where user_id = auth.uid() and day = current_date;
    end if;
  end if;
end $$;

-- Unclaimed prizes, marked as claimed in the same call; the app adds them to the wallet.
create function public.claim_room_prizes() returns table (kind text)
language sql volatile security definer set search_path = '' as $$
  update public.room_prizes set claimed = true where user_id = auth.uid() and not claimed returning room_prizes.kind;
$$;

-- My special timers and today's room minutes (drop_kind shows what today's roll gave, once rolled).
create function public.my_timers()
returns table (kind text, qty integer, saved integer, expires timestamptz, minutes numeric, rolled boolean, drop_kind text, streak integer, week_minutes integer, chance numeric)
language sql stable security definer set search_path = '' as $$
  select i.kind, i.qty, i.saved, i.expires, coalesce(d.minutes, 0), coalesce(d.rolled, false), d.drop_kind,
    public.room_streak(auth.uid()), public.week_minutes(auth.uid()),
    public.drop_chance(auth.uid(), greatest(1, (select count(*) from public.room_members m where m.room_id = (select room_id from public.room_members where user_id = auth.uid()))::integer))
  from (select 'none'::text as kind, 0 as qty, 0 as saved, null::timestamptz as expires
    union all select k.kind, coalesce(v.qty, 0), coalesce(g.done, 0), g.expires
      from (select distinct kind from (select kind from public.timer_inventory where user_id = auth.uid() union all select kind from public.timer_progress where user_id = auth.uid()) u) k
      left join public.timer_inventory v on v.user_id = auth.uid() and v.kind = k.kind
      left join public.timer_progress g on g.user_id = auth.uid() and g.kind = k.kind and (g.expires is null or g.expires > now())
      where coalesce(v.qty, 0) > 0 or g.done is not null) i
  left join public.room_minutes d on d.user_id = auth.uid() and d.day = current_date;
$$;

-- Host only: 'start' (from round 1), 'pause', 'resume' or 'stop'. Optionally new lengths when starting.
-- With kind, the session uses that special timer from the host's inventory: one item is spent when it first starts
-- (a tree or fireplace may then continue over more sessions). Candle, ice, potion = 90 min, hourglass = 120,
-- tree = 300 total (needs all 4 seats), fireplace = 180 total (3+ students). Candle and hourglass need 2+ students.
create function public.room_timer(action text, focus integer default null, rest integer default null, total integer default null, kind text default null)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare s public.study_rooms; n integer; goal integer; len integer; ran integer; saved integer; exp timestamptz;
begin
  select r.* into s from public.study_rooms r join public.room_members m on m.room_id = r.id
    where m.user_id = auth.uid() and r.host = auth.uid() for update of r;
  if s.id is null then raise exception 'host only'; end if;
  -- Bank the focus minutes of a session that is over or being stopped.
  if action = 'start' and s.timer_kind is not null and s.timer_start is not null then
    ran := floor(least(s.focus_minutes, extract(epoch from coalesce(s.timer_paused, now()) - s.timer_start) / 60.0));
    update public.study_rooms set timer_done = timer_done + ran where id = s.id returning * into s;
  end if;
  -- A candle, ice, potion or hourglass that is not finished in time disappears.
  if action in ('start', 'resume') and s.timer_expires is not null and s.timer_expires < now() then
    update public.study_rooms set timer_kind = null, timer_done = 0, timer_expires = null, timer_start = null, timer_paused = null where id = s.id returning * into s;
    if action = 'resume' then return; end if;
  end if;
  -- Stopping keeps the minutes done so far (see timer_save) so the student can continue later.
  if action = 'stop' and s.timer_kind is not null then perform public.timer_save(s.id, auth.uid()); end if;
  if action = 'start' then
    select count(*) into n from public.room_members where room_id = s.id;
    if kind is not null then
      goal := public.timer_goal(kind);
      if goal is null then raise exception 'unknown timer'; end if;
      if (kind = 'tree' and n < 4) or (kind = 'fireplace' and n < 3) or (kind in ('candle', 'hourglass') and n < 2) then raise exception 'not enough students'; end if;
      if s.timer_kind is distinct from kind or s.timer_done >= goal then -- a new item, or one saved from an earlier room
        delete from public.timer_progress where user_id = auth.uid() and timer_progress.kind = room_timer.kind returning done, expires into saved, exp;
        if saved is not null and exp is not null and exp < now() then saved := null; exp := null; end if; -- it vanished
        if saved is null then -- no saved progress: spend a new item
          update public.timer_inventory set qty = qty - 1 where user_id = auth.uid() and timer_inventory.kind = room_timer.kind and qty > 0;
          if not found then raise exception 'no such timer'; end if;
        end if;
        if saved is null then exp := case when kind in ('tree', 'fireplace') then null else now() + make_interval(mins => goal * 2) end; end if;
        update public.study_rooms set timer_kind = kind, timer_done = coalesce(saved, 0), timer_expires = exp where id = s.id returning * into s;
      end if;
      len := least(coalesce(focus, goal), goal - s.timer_done); -- tree and fireplace sessions: 30, 60 or 90
      if len < 1 then raise exception 'timer finished'; end if;
      update public.study_rooms set timer_start = now(), timer_paused = null, focus_minutes = len, break_minutes = 1, rounds = 1 where id = s.id;
    else
      update public.study_rooms set timer_kind = null, timer_done = 0, timer_expires = null, timer_start = now(), timer_paused = null,
        focus_minutes = coalesce(focus, focus_minutes), break_minutes = coalesce(rest, break_minutes),
        rounds = coalesce(total, rounds) where id = s.id;
    end if;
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
  break_minutes integer, rounds integer, timer_start timestamptz, timer_paused timestamptz, server_now timestamptz,
  timer_kind text, timer_done integer, timer_expires timestamptz)
language sql stable security definer set search_path = '' as $$
  select s.code, s.name, s.friends_only, s.theme, s.host = auth.uid(), s.focus_minutes, s.break_minutes, s.rounds,
    s.timer_start, s.timer_paused, now(), s.timer_kind, s.timer_done, s.timer_expires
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
  public.room_timer(text, integer, integer, integer, text), public.my_room(), public.room_people(), public.my_timers(), public.claim_room_prizes() from public, anon;
grant execute on function public.room_leave(), public.room_create(text, boolean), public.room_join(integer),
  public.room_invite(uuid), public.my_room_invites(), public.room_decline(integer), public.room_heartbeat(text, text[]), public.room_theme(text),
  public.room_timer(text, integer, integer, integer, text), public.my_room(), public.room_people(), public.my_timers(), public.claim_room_prizes() to authenticated;
