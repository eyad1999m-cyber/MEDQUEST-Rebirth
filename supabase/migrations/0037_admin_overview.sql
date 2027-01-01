-- The owner's Students page: active counts, the most active students and the database size, in one request.
-- Admins only (profiles.is_admin, checked here on the server). Reads what the app already saves; adds no table and no student request.
-- NOT APPLIED until the owner says yes. Apply after 0036. Rollback: supabase/rollback/0037_admin_overview.sql.
create function public.admin_overview() returns json
language plpgsql stable security definer set search_path = '' as $$
declare today date := (now() at time zone 'Africa/Cairo')::date;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_admin) then
    raise exception 'admins only' using errcode = '42501';
  end if;
  return json_build_object(
    'counts', (select json_build_object('total', count(*),
        'now', count(*) filter (where last_active > now() - interval '3 minutes'),
        'day', count(*) filter (where last_active > now() - interval '24 hours'),
        'week', count(*) filter (where last_active > now() - interval '7 days'),
        'month', count(*) filter (where last_active > now() - interval '30 days')) from public.profiles),
    'db_bytes', pg_catalog.pg_database_size(pg_catalog.current_database()),
    -- A signed-in student saves one player_daily row on each day they open the app.
    'days', (select json_agg(json_build_object('day', g.day, 'students', (select count(*) from public.player_daily d where d.day = g.day)) order by g.day)
      from (select today - n as day from generate_series(0, 13) n) g),
    -- Last 7 days. player_daily holds running totals, so a week is the newest total minus the one before the week.
    'top', (select coalesce(json_agg(t), '[]') from (
      select p.student_no, p.full_name, p.last_active, w.days,
        greatest(0, w.minutes - coalesce(b.study_minutes, 0)) as minutes, greatest(0, w.xp - coalesce(b.xp, 0)) as xp
      from (select d.user_id, count(*) as days, max(d.study_minutes) as minutes, max(d.xp) as xp
        from public.player_daily d where d.day between today - 6 and today + 1 group by d.user_id) w
      join public.profiles p on p.id = w.user_id
      left join lateral (select x.study_minutes, x.xp from public.player_daily x
        where x.user_id = w.user_id and x.day < today - 6 order by x.day desc limit 1) b on true
      order by w.days desc, minutes desc, xp desc, p.student_no limit 20) t));
end $$;
revoke execute on function public.admin_overview() from public, anon;
grant execute on function public.admin_overview() to authenticated;
