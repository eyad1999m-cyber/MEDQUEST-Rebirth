-- MEDQUEST teams: a private leaderboard a student makes and invites friends into.
-- Apply after 0011_leaderboard_rewards.sql. Rollback: supabase/rollback/0012_teams.sql.
-- A team exists only for its leaderboard. Joining a team shares your XP and study time with its members.
create table public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 30),
  owner uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
create table public.team_members (
  team_id uuid not null references public.teams (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  invited_by uuid references public.profiles (id) on delete set null,
  joined_at timestamptz, -- null while the invitation waits
  primary key (team_id, user_id)
);
create index team_members_user on public.team_members (user_id);
alter table public.teams enable row level security;
alter table public.team_members enable row level security;
revoke all on public.teams, public.team_members from public, anon, authenticated;

create function public.is_team_member(t uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.team_members m where m.team_id = t and m.user_id = auth.uid() and m.joined_at is not null);
$$;
revoke execute on function public.is_team_member(uuid) from public, anon, authenticated;

create function public.team_create(team_name text) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare t uuid;
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  if (select count(*) from public.teams where owner = auth.uid()) >= 5 then raise exception 'team limit'; end if;
  insert into public.teams (name, owner) values (btrim(team_name), auth.uid()) returning id into t;
  insert into public.team_members (team_id, user_id, joined_at) values (t, auth.uid(), now());
  return t;
end $$;

-- Any member may invite one of their own friends. Returns 'sent', 'already', 'full' or 'not_friend'.
create function public.team_invite(team uuid, friend uuid) returns text
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.is_team_member(team) then raise exception 'not a member'; end if;
  if not exists (select 1 from public.friendships f where f.accepted_at is not null
      and ((f.requester = auth.uid() and f.addressee = friend) or (f.addressee = auth.uid() and f.requester = friend)))
    or public.is_blocked(auth.uid(), friend) then return 'not_friend'; end if;
  if exists (select 1 from public.team_members where team_id = team and user_id = friend) then return 'already'; end if;
  if (select count(*) from public.team_members where team_id = team) >= 20 then return 'full'; end if;
  insert into public.team_members (team_id, user_id, invited_by) values (team, friend, auth.uid());
  return 'sent';
end $$;

-- Accept or decline my invitation.
create function public.team_respond(team uuid, accept boolean) returns void
language sql volatile security definer set search_path = '' as $$
  update public.team_members set joined_at = now() where accept and team_id = team and user_id = auth.uid() and joined_at is null;
  delete from public.team_members where not accept and team_id = team and user_id = auth.uid() and joined_at is null;
$$;

-- Leave a team. When the owner leaves, the team is deleted for everyone.
create function public.team_leave(team uuid) returns void
language sql volatile security definer set search_path = '' as $$
  delete from public.teams where id = team and owner = auth.uid();
  delete from public.team_members where team_id = team and user_id = auth.uid();
$$;

-- My teams and invitations.
create function public.my_teams()
returns table (id uuid, name text, mine boolean, joined boolean, members bigint, invited_by text)
language sql stable security definer set search_path = '' as $$
  select t.id, t.name, t.owner = auth.uid(), m.joined_at is not null,
    (select count(*) from public.team_members x where x.team_id = t.id and x.joined_at is not null),
    (select p.full_name from public.profiles p where p.id = m.invited_by)
  from public.team_members m join public.teams t on t.id = m.team_id
  where m.user_id = auth.uid()
  order by m.joined_at is not null, t.created_at;
$$;

-- Joined members of a team I belong to, with gains in the period (calendar periods, like the global board).
create function public.team_leaderboard(team uuid, period text)
returns table (id uuid, student_no bigint, full_name text, avatar jsonb, me boolean, xp integer, study_minutes integer)
language sql stable security definer set search_path = '' as $$
  with since as (
    select case period when 'day' then current_date
      when 'week' then current_date - ((extract(dow from current_date)::int + 1) % 7)
      when 'month' then date_trunc('month', current_date)::date else null end as d
  )
  select p.id, p.student_no, p.full_name, p.avatar, p.id = auth.uid(),
    coalesce(n.xp, 0) - coalesce(b.xp, 0), coalesce(n.study_minutes, 0) - coalesce(b.study_minutes, 0)
  from public.team_members m
  join public.profiles p on p.id = m.user_id
  cross join since
  left join lateral (select * from public.player_daily d where d.user_id = p.id order by d.day desc limit 1) n on true
  left join lateral (select * from public.player_daily d where d.user_id = p.id and since.d is not null and d.day < since.d
    order by d.day desc limit 1) b on true
  where m.team_id = team and m.joined_at is not null and public.is_team_member(team)
    and period in ('day', 'week', 'month', 'all');
$$;

revoke execute on function public.team_create(text), public.team_invite(uuid, uuid), public.team_respond(uuid, boolean),
  public.team_leave(uuid), public.my_teams(), public.team_leaderboard(uuid, text) from public, anon;
grant execute on function public.team_create(text), public.team_invite(uuid, uuid), public.team_respond(uuid, boolean),
  public.team_leave(uuid), public.my_teams(), public.team_leaderboard(uuid, text) to authenticated;
