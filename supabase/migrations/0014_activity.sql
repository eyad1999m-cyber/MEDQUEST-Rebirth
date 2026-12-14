-- MEDQUEST Social Hub S4: activity feed of friends' milestones.
-- Apply after 0013_friend_board_privacy.sql. Rollback: supabase/rollback/0014_activity.sql.
-- Events are written by the database itself when saved stats or prizes change, so the app posts nothing.
-- Friends see them when the author's show_activity is 'friends' (the default) and neither blocked the other.
create table public.activity (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('level', 'streak', 'bosses', 'hours', 'prize', 'title')),
  value integer not null,
  label text,
  created_at timestamptz not null default now()
);
create index activity_user_time on public.activity (user_id, created_at desc);
alter table public.activity enable row level security;
revoke all on public.activity from public, anon, authenticated;

-- The first milestone in the list that the change crossed, or null.
create function public.crossed(before integer, after integer, marks integer[]) returns integer
language sql immutable set search_path = '' as $$
  select max(m) from unnest(marks) m where before < m and after >= m;
$$;

create function public.activity_from_stats() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  p public.player_daily%rowtype;
  m integer;
begin
  if tg_op = 'UPDATE' then p := old;
  else select * into p from public.player_daily d where d.user_id = new.user_id and d.day < new.day order by d.day desc limit 1;
  end if;
  if p.user_id is null then return new; end if; -- first saved day: nothing to compare with
  if new.level > p.level then
    insert into public.activity (user_id, kind, value) values (new.user_id, 'level', new.level);
  end if;
  m := public.crossed(p.streak, new.streak, '{3,7,14,30,60,100,365}');
  if m is not null then insert into public.activity (user_id, kind, value) values (new.user_id, 'streak', m); end if;
  m := public.crossed(p.bosses, new.bosses, '{1,10,25,50,100,250,500}');
  if m is not null then insert into public.activity (user_id, kind, value) values (new.user_id, 'bosses', m); end if;
  m := public.crossed(p.study_minutes / 60, new.study_minutes / 60, '{10,25,50,100,250,500,1000}');
  if m is not null then insert into public.activity (user_id, kind, value) values (new.user_id, 'hours', m); end if;
  return new;
end $$;
create trigger player_daily_activity after insert or update on public.player_daily
  for each row execute function public.activity_from_stats();

create function public.activity_from_award() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.activity (user_id, kind, value, label)
    values (new.user_id, case when new.title is not null then 'title' else 'prize' end, new.rank, coalesce(new.title, new.kind));
  return new;
end $$;
create trigger leaderboard_award_activity after insert on public.leaderboard_awards
  for each row execute function public.activity_from_award();

-- My friends' milestones and my own, newest first.
create function public.friends_feed()
returns table (id bigint, user_id uuid, student_no bigint, full_name text, avatar jsonb, me boolean,
  kind text, value integer, label text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select a.id, p.id, p.student_no, p.full_name, p.avatar, p.id = auth.uid(), a.kind, a.value, a.label, a.created_at
  from public.activity a join public.profiles p on p.id = a.user_id
  where a.created_at > now() - interval '30 days'
    and (p.id = auth.uid() or (p.show_activity = 'friends' and not public.is_blocked(auth.uid(), p.id)
      and exists (select 1 from public.friendships f where f.accepted_at is not null
        and ((f.requester = auth.uid() and f.addressee = p.id) or (f.addressee = auth.uid() and f.requester = p.id)))))
  order by a.created_at desc, a.id desc
  limit 60;
$$;
revoke execute on function public.friends_feed() from public, anon;
grant execute on function public.friends_feed() to authenticated;
