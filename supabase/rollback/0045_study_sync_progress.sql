delete from public.study_sync where kind in ('session', 'used', 'owned', 'total');
alter table public.study_sync drop constraint study_sync_kind_check,
  add constraint study_sync_kind_check check (kind in ('card', 'deck', 'note', 'question', 'solved', 'miss'));
