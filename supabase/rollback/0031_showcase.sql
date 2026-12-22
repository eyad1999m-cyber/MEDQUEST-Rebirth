-- Rollback for 0031_showcase.sql. Students who chose 'everyone' for the hospital go back to 'friends'.
drop function if exists public.student_showcase(uuid);
alter table public.profiles drop column if exists show_books, drop column if exists show_archive, drop column if exists books;
update public.profiles set show_hospital = 'friends' where show_hospital = 'everyone';
alter table public.profiles drop constraint profiles_show_hospital_check;
alter table public.profiles add constraint profiles_show_hospital_check check (show_hospital in ('me', 'friends'));
