-- MEDQUEST cloud sync, phase C0: per-student tables with own-row RLS.
-- Apply once to the Supabase project (SQL editor or `supabase db push`). Rollback: supabase/rollback/0001_init.sql.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) <= 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Mirrors localStorage medquest.focus.sample.v1.<id>; id keeps the client's FL-… value.
create table public.focus_samples (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 64),
  subject text not null check (char_length(subject) between 1 and 120),
  topic text not null check (char_length(topic) between 1 and 120),
  name text check (char_length(name) <= 120),
  minutes integer not null check (minutes between 1 and 600),
  completed_at timestamptz not null,
  label_edited_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- Mirrors medquest.focus.position.v1.<id>. No unique slot constraint: offline devices may
-- briefly claim one slot, and the client resolves it with the existing reassignment rule.
create table public.cabinet_positions (
  user_id uuid not null default auth.uid(),
  sample_id text not null,
  page integer not null check (page between 0 and 999),
  shelf integer not null check (shelf between 0 and 2),
  slot integer not null check (slot between 0 and 5),
  moved_at timestamptz not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, sample_id),
  foreign key (user_id, sample_id) references public.focus_samples (user_id, id) on delete cascade
);

create table public.cloud_imports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  device_label text check (char_length(device_label) <= 80),
  sample_count integer not null check (sample_count >= 0),
  position_count integer not null check (position_count >= 0),
  backup_checksum text not null check (char_length(backup_checksum) <= 128),
  status text not null check (status in ('started', 'completed', 'failed')),
  created_at timestamptz not null default now()
);

create index focus_samples_pull on public.focus_samples (user_id, updated_at);
create index cabinet_positions_pull on public.cabinet_positions (user_id, updated_at);

-- Server-stamped updated_at for pull cursors; study time is immutable after insert.
create function public.touch() returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  if tg_table_name = 'focus_samples' and tg_op = 'UPDATE' then
    new.completed_at := old.completed_at;
    new.minutes := old.minutes;
  end if;
  return new;
end $$;
create trigger touch before insert or update on public.profiles for each row execute function public.touch();
create trigger touch before insert or update on public.focus_samples for each row execute function public.touch();
create trigger touch before insert or update on public.cabinet_positions for each row execute function public.touch();

create function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- Row Level Security: a signed-in student reaches only rows with their own id. No delete policies.
alter table public.profiles enable row level security;
alter table public.focus_samples enable row level security;
alter table public.cabinet_positions enable row level security;
alter table public.cloud_imports enable row level security;

revoke all on public.profiles, public.focus_samples, public.cabinet_positions, public.cloud_imports from anon;
revoke execute on function public.touch(), public.handle_new_user() from public, anon, authenticated;

create policy "read own profile" on public.profiles for select to authenticated
  using ((select auth.uid()) = id);
create policy "update own profile" on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "read own samples" on public.focus_samples for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "add own samples" on public.focus_samples for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "edit own samples" on public.focus_samples for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "read own positions" on public.cabinet_positions for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "add own positions" on public.cabinet_positions for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "edit own positions" on public.cabinet_positions for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "read own imports" on public.cloud_imports for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "log own imports" on public.cloud_imports for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "finish own imports" on public.cloud_imports for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
