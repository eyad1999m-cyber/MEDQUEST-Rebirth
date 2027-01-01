-- Pictures the student puts on book pages and notebook pages, kept on their account. 30 per student; admins have no limit.
-- Apply after 0048. Rollback: supabase/rollback/0049_study_pictures.sql. A progress reset must empty this bucket too.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pics', 'pics', false, 700000, array['image/jpeg']);

-- security definer: a policy on storage.objects cannot count that same table itself.
create function public.pics_room() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and is_admin)
    or (select count(*) from storage.objects where bucket_id = 'pics' and (storage.foldername(name))[1] = auth.uid()::text) < 30
$$;
revoke execute on function public.pics_room() from public, anon;
grant execute on function public.pics_room() to authenticated;

create policy pics_read on storage.objects for select to authenticated using (bucket_id = 'pics' and (storage.foldername(name))[1] = auth.uid()::text);
create policy pics_add on storage.objects for insert to authenticated with check (bucket_id = 'pics' and (storage.foldername(name))[1] = auth.uid()::text and public.pics_room());
create policy pics_remove on storage.objects for delete to authenticated using (bucket_id = 'pics' and (storage.foldername(name))[1] = auth.uid()::text);
