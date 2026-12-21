-- MEDQUEST feedback: a student sends 1-5 stars and an optional note; only admins (profiles.is_admin) can read it.
-- NOT APPLIED until the owner says yes. Apply after 0019. Rollback: supabase/rollback/0021_feedback.sql.
create table public.feedback (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  student_no bigint,
  stars smallint not null check (stars between 1 and 5),
  message text not null default '' check (char_length(message) <= 1000),
  created_at timestamptz not null default now()
);
create index feedback_time on public.feedback (created_at desc);
create index feedback_user on public.feedback (user_id);
alter table public.feedback enable row level security;
revoke all on public.feedback from anon, authenticated;
grant insert (stars, message, student_no) on public.feedback to authenticated;
grant select on public.feedback to authenticated;
create policy "send own feedback" on public.feedback for insert to authenticated with check ((select auth.uid()) = user_id);
-- Students cannot read feedback back, not even their own; only admins can.
create policy "admins read feedback" on public.feedback for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_admin));
