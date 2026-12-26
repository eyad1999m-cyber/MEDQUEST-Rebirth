-- The account also keeps study sessions, per-device XP and answer totals, used samples and shop purchases.
-- Apply after 0043. Rollback: supabase/rollback/0044_study_sync_progress.sql.
alter table public.study_sync drop constraint study_sync_kind_check,
  add constraint study_sync_kind_check check (kind in ('card', 'deck', 'note', 'question', 'solved', 'miss', 'session', 'used', 'owned', 'total'));
