-- The account also keeps saved infographics: a row each ('infographic') and a JPEG in the bucket. 40 per student; admins have no limit.
-- Apply after 0052, and never apply 0052 after this one (it would refuse 'infographic' rows). Rollback: supabase/rollback/0053_study_sync_infographics.sql.
-- A progress reset must empty this bucket too.
alter table public.study_sync drop constraint study_sync_kind_check,
  add constraint study_sync_kind_check check (kind in ('card', 'deck', 'note', 'question', 'solved', 'miss', 'session', 'used', 'owned', 'total', 'plan', 'setting', 'ach', 'infographic'));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('infographics', 'infographics', false, 1500000, array['image/jpeg']);

-- security definer: a policy on storage.objects cannot count that same table itself. A picture already there may always be replaced.
create function public.infographics_room(object_name text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and is_admin)
    or exists (select 1 from storage.objects where bucket_id = 'infographics' and name = object_name and (storage.foldername(name))[1] = auth.uid()::text)
    or (select count(*) from storage.objects where bucket_id = 'infographics' and (storage.foldername(name))[1] = auth.uid()::text) < 40
$$;
revoke execute on function public.infographics_room(text) from public, anon;
grant execute on function public.infographics_room(text) to authenticated;

create policy infographics_read on storage.objects for select to authenticated using (bucket_id = 'infographics' and (storage.foldername(name))[1] = auth.uid()::text);
create policy infographics_add on storage.objects for insert to authenticated with check (bucket_id = 'infographics' and (storage.foldername(name))[1] = auth.uid()::text and public.infographics_room(name));
create policy infographics_change on storage.objects for update to authenticated using (bucket_id = 'infographics' and (storage.foldername(name))[1] = auth.uid()::text) with check (bucket_id = 'infographics' and (storage.foldername(name))[1] = auth.uid()::text);
create policy infographics_remove on storage.objects for delete to authenticated using (bucket_id = 'infographics' and (storage.foldername(name))[1] = auth.uid()::text);
