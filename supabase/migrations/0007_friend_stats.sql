-- MEDQUEST Social Hub S2: friends' numbers for the friends list and profile, within each friend's privacy.
-- Apply after 0006_stats_privacy.sql. Rollback: supabase/rollback/0007_friend_stats.sql.

-- One row per accepted friend. Each group of columns is null when that friend hides it from friends:
-- show_stats (level..streak, week_minutes), show_battles (bosses), show_online (last_active).
create function public.friend_stats()
returns table (id uuid, level integer, xp integer, study_minutes integer, week_minutes integer, questions integer,
  correct integer, streak integer, bosses integer, last_active timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.id,
    case when st.ok then d.level end, case when st.ok then d.xp end, case when st.ok then d.study_minutes end,
    case when st.ok then d.study_minutes - coalesce(w.study_minutes, 0) end,
    case when st.ok then d.questions end, case when st.ok then d.correct end,
    -- A streak not saved today or yesterday has ended.
    case when st.ok then (case when d.day >= current_date - 1 then d.streak else 0 end) end,
    case when p.show_battles <> 'me' then d.bosses end,
    case when p.show_online <> 'me' then p.last_active end
  from public.friendships f
  join public.profiles p on p.id = case when f.requester = auth.uid() then f.addressee else f.requester end
  cross join lateral (select p.show_stats <> 'me' as ok) st
  left join lateral (select * from public.player_daily x where x.user_id = p.id order by x.day desc limit 1) d on true
  -- Totals at the end of the day before this week's 7 days, for study minutes this week.
  left join lateral (select * from public.player_daily x where x.user_id = p.id and x.day < current_date - 6
    order by x.day desc limit 1) w on true
  where f.accepted_at is not null and auth.uid() in (f.requester, f.addressee);
$$;
revoke execute on function public.friend_stats() from public, anon;
grant execute on function public.friend_stats() to authenticated;
