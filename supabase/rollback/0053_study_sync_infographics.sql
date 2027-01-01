-- Empty the bucket from the dashboard first: files cannot be deleted with SQL.
drop policy infographics_read on storage.objects;
drop policy infographics_add on storage.objects;
drop policy infographics_change on storage.objects;
drop policy infographics_remove on storage.objects;
drop function public.infographics_room(text);
delete from storage.buckets where id = 'infographics';
delete from public.study_sync where kind = 'infographic';
alter table public.study_sync drop constraint study_sync_kind_check,
  add constraint study_sync_kind_check check (kind in ('card', 'deck', 'note', 'question', 'solved', 'miss', 'session', 'used', 'owned', 'total', 'plan', 'setting', 'ach'));
