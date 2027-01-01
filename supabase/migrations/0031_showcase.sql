-- What other students may open from a student card: hospital, book list, patient archive. Look only.
-- Apply after 0030. Rollback: supabase/rollback/0031_showcase.sql.
-- Books and archive are off until the student turns them on. Books are titles and topics only, never files.
alter table public.profiles drop constraint profiles_show_hospital_check;
alter table public.profiles add constraint profiles_show_hospital_check check (show_hospital in ('me', 'friends', 'everyone'));
alter table public.profiles
  add column show_books text not null default 'me' check (show_books in ('me', 'friends', 'everyone')),
  add column show_archive text not null default 'me' check (show_archive in ('me', 'friends', 'everyone')),
  add column books jsonb not null default '[]' check (jsonb_typeof(books) = 'array' and pg_column_size(books) <= 20000);
grant update (show_books, show_archive, books) on public.profiles to authenticated;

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
