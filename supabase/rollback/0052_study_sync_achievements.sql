delete from public.study_sync where kind = 'ach';
alter table public.study_sync drop constraint study_sync_kind_check,
  add constraint study_sync_kind_check check (kind in ('card', 'deck', 'note', 'question', 'solved', 'miss', 'session', 'used', 'owned', 'total', 'plan', 'setting'));
