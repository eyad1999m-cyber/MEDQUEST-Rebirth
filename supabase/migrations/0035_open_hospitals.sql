-- Every signed-in student may open any student's hospital, patient archive and books, even an empty one,
-- and like a hospital. A student can still hide a part by choosing 'me' in Privacy.
-- Apply after 0034. Rollback: supabase/rollback/0035_open_hospitals.sql.
-- 'me' for books and archive was the 0031 default and can't be told from a choice, so the old values are kept
-- here and the rollback puts them back. On 2026-12-22 all 12 students were on the defaults (friends, me, me).
create table public.share_before_0035 as select id, show_hospital, show_books, show_archive from public.profiles;
alter table public.share_before_0035 enable row level security;
revoke all on public.share_before_0035 from public, anon, authenticated;
update public.profiles set show_hospital = 'everyone' where show_hospital = 'friends';
update public.profiles set show_books = 'everyone', show_archive = 'everyone';
alter table public.profiles alter column show_hospital set default 'everyone',
  alter column show_books set default 'everyone', alter column show_archive set default 'everyone';

create table public.hospital_likes (
  liker uuid not null references public.profiles (id) on delete cascade,
  owner uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (liker, owner),
  check (liker <> owner)
);
alter table public.hospital_likes enable row level security;
create index hospital_likes_owner on public.hospital_likes (owner);

-- Like or unlike; returns the new state. Reads and writes go through these functions only.
create function public.like_hospital(target uuid, liked boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or target = auth.uid() or public.is_blocked(auth.uid(), target) then return false; end if;
  if liked then
    insert into public.hospital_likes (liker, owner) values (auth.uid(), target) on conflict do nothing;
  else
    delete from public.hospital_likes where liker = auth.uid() and owner = target;
  end if;
  return liked;
end $$;
revoke execute on function public.like_hospital(uuid, boolean) from public, anon;
grant execute on function public.like_hospital(uuid, boolean) to authenticated;

drop function public.student_showcase(uuid);
create function public.student_showcase(target uuid)
returns table (hospital jsonb, books jsonb, archive jsonb, trophies jsonb, likes integer, liked boolean)
language sql stable security definer set search_path = '' as $$
  with r as (
    select p.*, p.id = auth.uid() as me
    from public.profiles p where p.id = target and auth.uid() is not null and not public.is_blocked(auth.uid(), p.id)
  )
  select
    case when r.me or r.show_hospital <> 'me' then coalesce(h.state, '{}') end,
    case when r.me or r.show_books <> 'me' then r.books end,
    case when r.me or r.show_archive <> 'me' then coalesce(h.care -> 'history', '[]') end,
    case when r.me or r.show_battles <> 'me' then r.trophies end,
    (select count(*)::integer from public.hospital_likes l where l.owner = r.id),
    exists (select 1 from public.hospital_likes l where l.owner = r.id and l.liker = auth.uid())
  from r left join public.hospitals h on h.user_id = r.id;
$$;
revoke execute on function public.student_showcase(uuid) from public, anon;
grant execute on function public.student_showcase(uuid) to authenticated;
