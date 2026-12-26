-- The student's own writing (flashcards, deck names, highlights, notes, bookmarks, drawings) kept on the account.
-- Books and pictures stay on the device. Apply after 0041. Rollback: supabase/rollback/0042_study_sync.sql.
-- A progress reset must empty this table too.
create table public.study_sync (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('card', 'deck', 'note')),
  id text not null check (char_length(id) between 1 and 300),
  data jsonb check (octet_length(data::text) <= 200000),
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, kind, id)
);
create index study_sync_changed on public.study_sync (user_id, updated_at);
alter table public.study_sync enable row level security;
create policy study_sync_own on public.study_sync for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.study_sync from anon, authenticated;
grant select, insert, update on public.study_sync to authenticated;

-- The server's clock orders the changes, not the device's.
create function public.study_sync_stamp() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
create trigger study_sync_stamp before insert or update on public.study_sync for each row execute function public.study_sync_stamp();

-- One student can't fill the free plan's 500 MB: 3 MB and 20,000 things each.
create function public.study_sync_room() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) > 20000 or coalesce(sum(pg_column_size(s.data)), 0) > 3000000 from public.study_sync s where s.user_id = auth.uid()) then
    raise exception 'study_sync_full';
  end if;
  return null;
end $$;
create trigger study_sync_room_i after insert on public.study_sync for each statement execute function public.study_sync_room();
create trigger study_sync_room_u after update on public.study_sync for each statement execute function public.study_sync_room();
revoke execute on function public.study_sync_room(), public.study_sync_stamp() from public, anon, authenticated;
