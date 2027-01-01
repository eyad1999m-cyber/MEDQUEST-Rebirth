-- A student may hide their name on the global leaderboard: others see "Doctor", no Player ID, the default look.
-- Apply after 0038. Rollback: supabase/rollback/0040_hide_name.sql.
alter table public.profiles add column hide_name boolean not null default false;
grant update (hide_name) on public.profiles to authenticated;

create or replace function public.global_leaderboard(period text)
returns table (id uuid, student_no bigint, full_name text, avatar jsonb, level integer, value integer, study_minutes integer, rank bigint, me boolean)
language sql stable security definer set search_path = '' as $$
  with since as (
    -- Calendar periods so everyone restarts together: the week starts on Saturday, the month on the 1st.
    select case period when 'day' then current_date
      when 'week' then current_date - ((extract(dow from current_date)::int + 1) % 7)
      when 'month' then date_trunc('month', current_date)::date else null end as d
  ), scored as (
    -- Hidden names show as Doctor, with no Player ID or look, so the row can't be traced back.
    select p.id, case when p.hide_name and p.id <> auth.uid() then null else p.student_no end as student_no,
      case when p.hide_name and p.id <> auth.uid() then 'Doctor' else p.full_name end as full_name,
      case when p.hide_name and p.id <> auth.uid() then '{}'::jsonb else p.avatar end as avatar, n.level, p.hide_name and p.id <> auth.uid() as masked,
      n.xp - coalesce(b.xp, 0) as value, n.study_minutes - coalesce(b.study_minutes, 0) as study_minutes
    from public.profiles p
    cross join since
    join lateral (select * from public.player_daily d where d.user_id = p.id order by d.day desc limit 1) n on true
    left join lateral (select * from public.player_daily d where d.user_id = p.id and since.d is not null and d.day < since.d
      order by d.day desc limit 1) b on true
    where p.full_name is not null and (p.show_ranking or p.id = auth.uid())
      and not public.is_blocked(auth.uid(), p.id)
  ), ranked as (
    select s.*, rank() over (order by s.value desc) as rank from scored s
    -- A hidden student sees their own number but takes no place.
    where s.value > 0 and (s.id <> auth.uid() or (select show_ranking from public.profiles where id = auth.uid()))
  )
  select * from (
  select case when r.masked then null else r.id end, r.student_no, r.full_name, r.avatar, r.level, r.value, r.study_minutes, r.rank, r.id = auth.uid()
    from ranked r where r.rank <= 50 or r.id = auth.uid()
  union all
  select s.id, s.student_no, s.full_name, s.avatar, s.level, s.value, s.study_minutes, 0, true
    from scored s where s.id = auth.uid() and not exists (select 1 from ranked where id = auth.uid())
  ) u order by u.rank = 0, u.rank, u.value desc
$$;
