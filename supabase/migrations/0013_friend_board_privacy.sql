-- MEDQUEST friends leaderboard: every friend shows (zero when they saved no stats yet), and each
-- student chooses whether friends see them there, like show_ranking does for the global board.
-- Apply after 0012_teams.sql. Rollback: supabase/rollback/0013_friend_board_privacy.sql.
alter table public.profiles add column show_friend_board boolean not null default true;
grant update (show_friend_board) on public.profiles to authenticated;

create or replace function public.friends_leaderboard(period text)
returns table (id uuid, student_no bigint, full_name text, avatar jsonb, me boolean, xp integer, study_minutes integer,
  questions integer, bosses integer, streak integer)
language sql stable security definer set search_path = '' as $$
  with since as (
    -- Calendar periods, the same as the global board: the week starts on Saturday, the month on the 1st.
    select case period when 'day' then current_date
      when 'week' then current_date - ((extract(dow from current_date)::int + 1) % 7)
      when 'month' then date_trunc('month', current_date)::date else null end as d
  ), people as (
    select auth.uid() as id
    union
    select case when f.requester = auth.uid() then f.addressee else f.requester end
      from public.friendships f where f.accepted_at is not null and auth.uid() in (f.requester, f.addressee)
  )
  select p.id, p.student_no, p.full_name, p.avatar, p.id = auth.uid(),
    coalesce(n.xp, 0) - coalesce(b.xp, 0), coalesce(n.study_minutes, 0) - coalesce(b.study_minutes, 0),
    coalesce(n.questions, 0) - coalesce(b.questions, 0),
    case when p.id = auth.uid() or p.show_battles <> 'me' then coalesce(n.bosses, 0) - coalesce(b.bosses, 0) end,
    case when n.day >= current_date - 1 then n.streak else 0 end
  from people x
  join public.profiles p on p.id = x.id
  cross join since
  left join lateral (select * from public.player_daily d where d.user_id = p.id order by d.day desc limit 1) n on true
  left join lateral (select * from public.player_daily d where d.user_id = p.id and since.d is not null and d.day < since.d
    order by d.day desc limit 1) b on true
  where auth.uid() is not null and period in ('day', 'week', 'month', 'all')
    and (p.id = auth.uid() or (p.show_friend_board and p.show_stats <> 'me' and not public.is_blocked(auth.uid(), p.id)));
$$;
