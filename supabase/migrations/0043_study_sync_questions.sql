-- The account also keeps the Practice questions, which questions were solved, and the ones waiting in Revenge Mode.
-- Apply after 0042. Rollback: supabase/rollback/0043_study_sync_questions.sql.
alter table public.study_sync drop constraint study_sync_kind_check,
  add constraint study_sync_kind_check check (kind in ('card', 'deck', 'note', 'question', 'solved', 'miss'));
