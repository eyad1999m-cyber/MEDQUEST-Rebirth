-- Bestiary and Timer book: every signed-in student may look, unless the battle record is kept private (show_battles = 'me').
-- Apply after 0032. Rollback: supabase/rollback/0034_trophies_everyone.sql.
create or replace function public.student_showcase(target uuid)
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
