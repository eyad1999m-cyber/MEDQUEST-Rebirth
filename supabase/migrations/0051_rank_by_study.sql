-- Ranked by study time. Every student with at least 1 minute of study in the period is on the global leaderboard (I always see myself). Who hides their name (hide_name) or hides from the ranking
-- (show_ranking off) shows as "Doctor": no name, Player ID, look or id reach other students.
-- Apply after 0050. Rollback: supabase/rollback/0051_rank_by_study.sql (back to 0050).
create or replace function public.global_leaderboard(period text)
returns table (id uuid, student_no bigint, full_name text, avatar jsonb, level integer, value integer, study_minutes integer, rank bigint, me boolean)
language sql stable security definer set search_path = '' as $$
  with since as (
    -- Calendar periods so everyone restarts together: the week starts on Saturday, the month on the 1st.
    select case period when 'day' then current_date
      when 'week' then current_date - ((extract(dow from current_date)::int + 1) % 7)
      when 'month' then date_trunc('month', current_date)::date else null end as d
  ), scored as (
    select p.id, p.student_no, p.full_name, p.avatar, coalesce(n.level, 1) as level,
      (p.hide_name or not p.show_ranking) and p.id <> auth.uid() as masked,
      coalesce(n.xp, 0) - coalesce(b.xp, 0) as value, coalesce(n.study_minutes, 0) - coalesce(b.study_minutes, 0) as study_minutes
    from public.profiles p
    cross join since
    left join lateral (select * from public.player_daily d where d.user_id = p.id order by d.day desc limit 1) n on true
    left join lateral (select * from public.player_daily d where d.user_id = p.id and since.d is not null and d.day < since.d
      order by d.day desc limit 1) b on true
    where p.full_name is not null and not public.is_blocked(auth.uid(), p.id)
  ), ranked as (
    select s.*, rank() over (order by s.study_minutes desc, s.value desc) as rank from scored s
    where s.study_minutes >= 1 or s.id = auth.uid()
  )
  select case when masked then null else r.id end,
    case when masked then null else r.student_no end,
    case when masked then 'Doctor' else r.full_name end,
    case when masked then '{}'::jsonb else r.avatar end,
    r.level, r.value, r.study_minutes, r.rank, r.id = auth.uid()
  from ranked r where r.rank <= 1000 or r.id = auth.uid()
  order by r.rank, r.study_minutes desc
$$;
