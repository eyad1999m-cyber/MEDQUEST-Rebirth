-- Empty the bucket in the Storage dashboard first.
drop policy lectures_read on storage.objects;
delete from storage.buckets where id = 'lectures';
