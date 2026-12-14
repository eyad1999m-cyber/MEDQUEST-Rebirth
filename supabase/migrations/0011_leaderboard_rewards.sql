-- MEDQUEST leaderboard rewards: weekly coins and pills, monthly titles.
-- Apply after 0010_one_ranking.sql. Rollback: supabase/rollback/0011_leaderboard_rewards.sql.
-- The prizes live in a table so the owner can change them from the Supabase table editor, no code change.
create table public.leaderboard_prizes (
  kind text not null check (kind in ('week', 'month')),
  max_rank integer not null check (max_rank between 1 and 1000), -- ranks above the previous row, up to this one
  coins integer not null default 0 check (coins >= 0),
  pills integer not null default 0 check (pills >= 0),
  title text check (title is null or length(title) between 1 and 60),
  primary key (kind, max_rank)
);
alter table public.leaderboard_prizes enable row level security;
revoke all on public.leaderboard_prizes from public, anon, authenticated;
grant select on public.leaderboard_prizes to authenticated; -- the app shows the prize list
create policy prizes_read on public.leaderboard_prizes for select to authenticated using (true);
insert into public.leaderboard_prizes (kind, max_rank, coins, pills, title) values
  ('week', 1, 1000, 10, null), ('week', 2, 700, 7, null), ('week', 3, 500, 5, null),
  ('week', 10, 250, 3, null), ('week', 25, 100, 2, null), ('week', 50, 50, 1, null),
  ('month', 1, 0, 0, 'Doctor of the Month'), ('month', 2, 0, 0, 'Silver Doctor'), ('month', 3, 0, 0, 'Bronze Doctor');

-- One row per student per finished week or month they placed in. The primary key stops a second claim.
create table public.leaderboard_awards (
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('week', 'month')),
  period_start date not null,
  rank integer not null,
  coins integer not null,
  pills integer not null,
  title text,
  created_at timestamptz not null default now(),
  primary key (user_id, kind, period_start)
);
alter table public.leaderboard_awards enable row level security;
revoke all on public.leaderboard_awards from public, anon, authenticated;

-- XP gained in [start, finish) by every ranked student, ranked. Same rules as global_leaderboard.
create function public.period_ranks(start date, finish date)
returns table (id uuid, rank bigint)
language sql stable security definer set search_path = '' as $$
  select s.id, rank() over (order by s.gain desc) from (
    select p.id, n.xp - coalesce(b.xp, 0) as gain
    from public.profiles p
    join lateral (select xp from public.player_daily d where d.user_id = p.id and d.day < finish order by d.day desc limit 1) n on true
    left join lateral (select xp from public.player_daily d where d.user_id = p.id and d.day < start order by d.day desc limit 1) b on true
    where p.full_name is not null and p.show_ranking
  ) s where s.gain > 0
$$;
revoke execute on function public.period_ranks(date, date) from public, anon, authenticated;

-- Called when the app opens: awards the last finished week (Saturday to Friday) and month if I placed.
-- Returns only the awards made by this call, so the app adds the coins and pills once.
-- shortcut: only the latest finished week and month are checked; a student away longer misses older prizes.
create function public.claim_leaderboard_awards()
returns table (kind text, period_start date, rank integer, coins integer, pills integer, title text)
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  wk date := current_date - ((extract(dow from current_date)::int + 1) % 7);
  mo date := date_trunc('month', current_date)::date;
begin
  if me is null then return; end if;
  return query
  with periods (kind, start, finish) as (values ('week', wk - 7, wk), ('month', (mo - interval '1 month')::date, mo)),
  placed as (
    select pe.kind, pe.start, r.rank::integer as rank,
      (select z from public.leaderboard_prizes z where z.kind = pe.kind and z.max_rank >= r.rank order by z.max_rank limit 1) as z
    from periods pe cross join lateral public.period_ranks(pe.start, pe.finish) r where r.id = me
  ), added as (
    insert into public.leaderboard_awards as a (user_id, kind, period_start, rank, coins, pills, title)
    select me, p.kind, p.start, p.rank, (p.z).coins, (p.z).pills, (p.z).title from placed p where (p.z).max_rank is not null
    on conflict do nothing
    returning a.kind, a.period_start, a.rank, a.coins, a.pills, a.title
  ) select * from added;
end $$;
revoke execute on function public.claim_leaderboard_awards() from public, anon;
grant execute on function public.claim_leaderboard_awards() to authenticated;

-- Monthly titles of the given students, newest first, for showing under their names.
create function public.student_titles(ids uuid[])
returns table (user_id uuid, title text, period_start date)
language sql stable security definer set search_path = '' as $$
  select a.user_id, a.title, a.period_start from public.leaderboard_awards a
  where a.user_id = any(ids) and a.kind = 'month' and a.title is not null
  order by a.period_start desc
$$;
revoke execute on function public.student_titles(uuid[]) from public, anon;
grant execute on function public.student_titles(uuid[]) to authenticated;
