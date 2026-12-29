-- Empty the bucket from the dashboard first: files cannot be deleted with SQL.
drop policy pics_read on storage.objects;
drop policy pics_add on storage.objects;
drop policy pics_remove on storage.objects;
drop function public.pics_room();
delete from storage.buckets where id = 'pics';
