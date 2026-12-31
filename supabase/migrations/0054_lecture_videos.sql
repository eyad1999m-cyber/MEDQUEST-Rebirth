-- Lecture videos of one student's own account: private bucket "lectures", files under <user id>/.
-- Each student may only read their own folder. Nobody can add, change or remove through the site.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('lectures', 'lectures', false, 52428800, array['video/mp4']);
create policy lectures_read on storage.objects for select to authenticated using (bucket_id = 'lectures' and (storage.foldername(name))[1] = auth.uid()::text);
