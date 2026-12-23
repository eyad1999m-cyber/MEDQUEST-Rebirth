-- The owner's Students page: find a student, reset one student's progress, or remove one account.
-- Admins only, checked here on the server; never on yourself or another admin. Neither can be undone.
-- NOT APPLIED until the owner says yes. Put the web version that knows per-student resets live first (src/cloud/progressReset.ts).
-- Apply after 0037. Rollback: supabase/rollback/0038_admin_students.sql.

-- Already on medquest-rebirth from the 2026-12-22 reset; here so every database has it. A device known before a reset can't bring its old coins back.
create table if not exists public.reset_devices (user_id uuid, device uuid, primary key (user_id, device));
alter table public.reset_devices enable row level security;
revoke all on public.reset_devices from public, anon, authenticated;
create or replace function public.skip_reset_device() returns trigger language plpgsql set search_path = '' as $$
begin
  if exists (select 1 from public.reset_devices r where r.user_id = new.user_id and r.device = new.device) then return null; end if;
  return new;
end $$;
revoke execute on function public.skip_reset_device() from public, anon, authenticated;
drop trigger if exists skip_reset_device on public.coin_devices;
create trigger skip_reset_device before insert on public.coin_devices for each row execute function public.skip_reset_device();

-- One student's latest reset. Everyone else keeps the reset of 2026-12-22.
create table public.student_resets (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  epoch text not null
);
alter table public.student_resets enable row level security;
revoke all on public.student_resets from public, anon, authenticated;
create or replace function public.progress_epoch() returns text
language sql stable security definer set search_path = '' as $$
  select coalesce((select epoch from public.student_resets where user_id = auth.uid()), 'reset-2026-12-22');
$$;

-- The student an admin may act on, or an error.
create function public.admin_target(no bigint) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare t public.profiles%rowtype;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_admin) then
    raise exception 'admins only' using errcode = '42501';
  end if;
  select * into t from public.profiles where student_no = no;
  if t.id is null then raise exception 'no such student'; end if;
  if t.is_admin then raise exception 'not on an admin' using errcode = '42501'; end if; -- also covers yourself
  return t.id;
end $$;

-- By student number (13 or MQ-000013) or part of the name; an empty search lists the newest accounts.
-- idle: only students who have not opened the app for 7 days, the longest away first.
create function public.admin_students(q text, idle boolean default false)
returns table (student_no bigint, full_name text, last_active timestamptz, created_at timestamptz, is_admin boolean)
language plpgsql stable security definer set search_path = '' as $$
declare word text := lower(btrim(coalesce(q, '')));
  no bigint := case when word ~ '^(mq-?)?\d{1,12}$' then regexp_replace(word, '\D', '', 'g')::bigint end;
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin) then
    raise exception 'admins only' using errcode = '42501';
  end if;
  return query select p.student_no, p.full_name, p.last_active, p.created_at, p.is_admin from public.profiles p
    where p.student_no = no or (no is null and position(word in lower(coalesce(p.full_name, ''))) > 0)
      and (not idle or p.last_active is null or p.last_active <= now() - interval '7 days')
    order by case when idle then coalesce(p.last_active, '-infinity') end, p.created_at desc limit 50;
end $$;

-- Like a new account: progress, coins, hospital, books list and prizes go. Sign-in, student number, card details,
-- friends, teams, rooms and feedback stay. Each of the student's devices clears itself on its next save (progress_epoch).
create function public.admin_reset_student(no bigint) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare t uuid := public.admin_target(no);
begin
  insert into public.student_resets values (t, 'student-' || gen_random_uuid()) on conflict (user_id) do update set epoch = excluded.epoch;
  insert into public.reset_devices select user_id, device from public.coin_devices where user_id = t on conflict do nothing;
  delete from public.coin_devices where user_id = t;
  delete from public.player_daily where user_id = t;
  delete from public.activity where user_id = t;
  delete from public.leaderboard_awards where user_id = t;
  delete from public.room_minutes where user_id = t;
  delete from public.room_prizes where user_id = t;
  delete from public.timer_inventory where user_id = t;
  delete from public.timer_progress where user_id = t;
  delete from public.hospital_likes where owner = t;
  delete from public.hospitals where user_id = t;
  delete from public.focus_samples where user_id = t; -- cabinet_positions follow
  delete from public.cloud_imports where user_id = t;
  delete from public.challenges where challenger = t or opponent = t; -- scored from the totals that just went
  update public.profiles set books = '[]', trophies = '{}',
    avatar = case when full_name is null then avatar else jsonb_strip_nulls(jsonb_build_object('again', true, 'gender', gender)) end where id = t;
end $$;

-- Deletes the account; every table follows through its foreign keys.
create function public.admin_remove_student(no bigint) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare t uuid := public.admin_target(no);
begin
  -- Other students keep their team and study room: the longest member takes over.
  update public.teams s set owner = m.user_id
    from (select distinct on (team_id) team_id, user_id from public.team_members where user_id <> t and joined_at is not null order by team_id, joined_at) m
    where s.owner = t and m.team_id = s.id;
  update public.study_rooms s set host = m.user_id, timer_kind = null, timer_done = 0, timer_expires = null
    from (select distinct on (room_id) room_id, user_id from public.room_members where user_id <> t order by room_id, joined_at) m
    where s.host = t and m.room_id = s.id;
  delete from public.reset_devices where user_id = t;
  if to_regclass('public.share_before_0035') is not null then delete from public.share_before_0035 where id = t; end if;
  delete from auth.users where id = t;
end $$;

revoke execute on function public.admin_target(bigint) from public, anon, authenticated;
revoke execute on function public.admin_students(text, boolean), public.admin_reset_student(bigint), public.admin_remove_student(bigint) from public, anon;
grant execute on function public.admin_students(text, boolean), public.admin_reset_student(bigint), public.admin_remove_student(bigint) to authenticated;
