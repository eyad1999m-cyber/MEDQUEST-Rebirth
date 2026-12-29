-- Bestiary and Timer book on the account, so other students can open them from the student card. Look only.
-- Apply after 0031. Rollback: supabase/rollback/0032_trophies.sql. Shown like battles (show_battles, default friends).
alter table public.profiles
  add column trophies jsonb not null default '{}' check (jsonb_typeof(trophies) = 'object' and pg_column_size(trophies) <= 8000);
grant update (trophies) on public.profiles to authenticated;

drop function public.student_showcase(uuid);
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
    case when r.me or r.show_battles = 'everyone' or (r.show_battles = 'friends' and r.friend) then r.trophies end
  from r left join public.hospitals h on h.user_id = r.id;
$$;
revoke execute on function public.student_showcase(uuid) from public, anon;
grant execute on function public.student_showcase(uuid) to authenticated;
