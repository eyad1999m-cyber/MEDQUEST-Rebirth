-- Rollback for 0035: likes go away, sharing defaults back to 0031/0034 (sharing choices restored from share_before_0035).
drop function if exists public.student_showcase(uuid);
drop function if exists public.like_hospital(uuid, boolean);
drop table if exists public.hospital_likes;
update public.profiles p set show_hospital = b.show_hospital, show_books = b.show_books, show_archive = b.show_archive
  from public.share_before_0035 b where b.id = p.id;
drop table if exists public.share_before_0035;
alter table public.profiles alter column show_hospital set default 'friends', alter column show_books set default 'me', alter column show_archive set default 'me';
create function public.student_showcase(target uuid)
returns table (hospital jsonb, books jsonb, archive jsonb, trophies jsonb)
language sql stable security definer set search_path = '' as $$
  with r as (
    select p.*, p.id = auth.uid() as me,
      exists (select 1 from public.friendships f where f.accepted_at is not null
        and ((f.requester = auth.uid() and f.addressee = p.id) or (f.addressee = auth.uid() and f.requester = p.id))) as friend
    from public.profiles p where p.id = target and auth.uid() is not null and not public.is_blocked(auth.uid(), p.id)
  )
  select
    case when r.me or r.show_hospital = 'everyone' or (r.show_hospital = 'friends' and r.friend) then h.state end,
    case when r.me or r.show_books = 'everyone' or (r.show_books = 'friends' and r.friend) then r.books end,
    case when r.me or r.show_archive = 'everyone' or (r.show_archive = 'friends' and r.friend) then h.care -> 'history' end,
    case when r.me or r.show_battles <> 'me' then r.trophies end
  from r left join public.hospitals h on h.user_id = r.id;
$$;
revoke execute on function public.student_showcase(uuid) from public, anon;
grant execute on function public.student_showcase(uuid) to authenticated;
