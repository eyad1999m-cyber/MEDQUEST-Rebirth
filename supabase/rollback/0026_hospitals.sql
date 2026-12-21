drop function if exists public.friend_hospitals();
drop table if exists public.hospitals;
alter table public.profiles drop column if exists show_hospital;
