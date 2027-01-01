-- Each student's hospital saved on their account, and friends can visit it (look only).
-- Apply after 0024 (0025 is optional). Rollback: supabase/rollback/0026_hospitals.sql.
-- Levels are bought in the browser and sent as-is, so they are for show and must not pay real rewards.
create table public.hospitals (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  state jsonb not null check (jsonb_typeof(state) = 'object' and pg_column_size(state) <= 4000),
  updated_at timestamptz not null default now()
);
create trigger touch before insert or update on public.hospitals for each row execute function public.touch();
alter table public.hospitals enable row level security;
revoke all on public.hospitals from anon, authenticated;
grant select, insert (user_id, state), update (state) on public.hospitals to authenticated;
create policy "read own hospital" on public.hospitals for select to authenticated using ((select auth.uid()) = user_id);
create policy "add own hospital" on public.hospitals for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "edit own hospital" on public.hospitals for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

alter table public.profiles add column show_hospital text not null default 'friends' check (show_hospital in ('me', 'friends'));
grant update (show_hospital) on public.profiles to authenticated;

-- Hospitals of accepted friends who share theirs. Blocking ends the friendship, so blocked pairs never match.
create function public.friend_hospitals()
returns table (id uuid, student_no bigint, full_name text, state jsonb, updated_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.id, p.student_no, p.full_name, h.state, h.updated_at
  from public.friendships f
  join public.profiles p on p.id = case when f.requester = auth.uid() then f.addressee else f.requester end
  join public.hospitals h on h.user_id = p.id
  where f.accepted_at is not null and auth.uid() in (f.requester, f.addressee) and p.show_hospital <> 'me'
  order by p.full_name;
$$;
revoke execute on function public.friend_hospitals() from public, anon;
grant execute on function public.friend_hospitals() to authenticated;
