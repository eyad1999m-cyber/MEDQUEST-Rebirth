-- Rollback for 0032_trophies.sql: back to the 0031 student_showcase.
drop function if exists public.student_showcase(uuid);
alter table public.profiles drop column if exists trophies;
create function public.student_showcase(target uuid)
returns table (hospital jsonb, books jsonb, archive jsonb)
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
    case when r.me or r.show_archive = 'everyone' or (r.show_archive = 'friends' and r.friend) then h.care -> 'history' end
  from r left join public.hospitals h on h.user_id = r.id;
$$;
revoke execute on function public.student_showcase(uuid) from public, anon;
grant execute on function public.student_showcase(uuid) to authenticated;
