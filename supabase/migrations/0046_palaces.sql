-- Memory palaces made for one student: a room of the hospital with a fact on each thing in it. Rows are written by SQL
-- only (they are made to order); the student reads their own and saves their review dates. Apply after 0045.
-- Rollback: supabase/rollback/0046_palaces.sql.
create table public.palaces (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 80),
  subject text not null check (char_length(subject) between 1 and 120),
  topic text not null check (char_length(topic) between 1 and 120),
  title text not null check (char_length(title) between 1 and 160),
  room text not null check (room in ('room', 'reception', 'er', 'lab', 'pharmacy', 'ultrasound', 'ot', 'icu', 'garage')),
  data jsonb not null check (octet_length(data::text) <= 300000),
  review jsonb not null default '{}' check (jsonb_typeof(review) = 'object' and octet_length(review::text) <= 20000),
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);
alter table public.palaces enable row level security;
create policy palaces_read_own on public.palaces for select to authenticated using (user_id = auth.uid());
create policy palaces_review_own on public.palaces for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.palaces from anon, authenticated;
grant select, update (review) on public.palaces to authenticated;
