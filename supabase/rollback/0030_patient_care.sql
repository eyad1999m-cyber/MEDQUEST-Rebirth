-- Each device keeps its own copy of the patient and the archive.
alter table public.hospitals drop column if exists care;
