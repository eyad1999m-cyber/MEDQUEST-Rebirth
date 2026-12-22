-- MEDQUEST Social Hub S3: friends leaderboard for a period (day | week | month | all), me included.
-- Apply after 0007_friend_stats.sql. Rollback: supabase/rollback/0008_friends_leaderboard.sql.
-- Gains = newest running total minus the last total saved before the period started.
-- Friends who hide statistics are left out; battles follow show_battles.
create function public.friends_leaderboard(period text)
returns table (id uuid, student_no bigint, full_name text, avatar jsonb, me boolean, xp integer, study_minutes integer,
  questions integer, bosses integer, streak integer)
language sql stable security definer set search_path = '' as $$
  with since as (
    select case period when 'day' then current_date when 'week' then current_date - 6
      when 'month' then current_date - 29 else null end as d
  ), people as (
    select auth.uid() as id
    union
    select case when f.requester = auth.uid() then f.addressee else f.requester end
      from public.friendships f where f.accepted_at is not null and auth.uid() in (f.requester, f.addressee)
  )
  select p.id, p.student_no, p.full_name, p.avatar, p.id = auth.uid(),
    n.xp - coalesce(b.xp, 0), n.study_minutes - coalesce(b.study_minutes, 0),
    n.questions - coalesce(b.questions, 0),
    case when p.id = auth.uid() or p.show_battles <> 'me' then n.bosses - coalesce(b.bosses, 0) end,
    case when n.day >= current_date - 1 then n.streak else 0 end
  from people x
  join public.profiles p on p.id = x.id
  cross join since
  join lateral (select * from public.player_daily d where d.user_id = p.id order by d.day desc limit 1) n on true
  left join lateral (select * from public.player_daily d where d.user_id = p.id and since.d is not null and d.day < since.d
    order by d.day desc limit 1) b on true
  where auth.uid() is not null and period in ('day', 'week', 'month', 'all')
    and (p.id = auth.uid() or p.show_stats <> 'me');
$$;
revoke execute on function public.friends_leaderboard(text) from public, anon;
grant execute on function public.friends_leaderboard(text) to authenticated;
