-- The account also keeps the Study Plans ('plan', one row per plan) and the settings of reminders ('setting').
-- Apply after 0045. Rollback: supabase/rollback/0048_study_sync_plans.sql.
alter table public.study_sync drop constraint study_sync_kind_check,
  add constraint study_sync_kind_check check (kind in ('card', 'deck', 'note', 'question', 'solved', 'miss', 'session', 'used', 'owned', 'total', 'plan', 'setting'));
