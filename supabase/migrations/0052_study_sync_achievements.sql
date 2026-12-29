-- The account also keeps the student's achievement progress and claimed stars ('ach', one row), so a star is paid once per account, not once per device.
-- Apply after 0051 (study_sync kinds from 0048). Rollback: supabase/rollback/0052_study_sync_achievements.sql.
alter table public.study_sync drop constraint study_sync_kind_check,
  add constraint study_sync_kind_check check (kind in ('card', 'deck', 'note', 'question', 'solved', 'miss', 'session', 'used', 'owned', 'total', 'plan', 'setting', 'ach'));
