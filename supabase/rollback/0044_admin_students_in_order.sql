-- Rollback for 0044: the 50 newest accounts first, as in 0038.
create or replace function public.admin_students(q text, idle boolean default false)
returns table (student_no bigint, full_name text, last_active timestamptz, created_at timestamptz, is_admin boolean)
language plpgsql stable security definer set search_path = '' as $$
declare word text := lower(btrim(coalesce(q, '')));
  no bigint := case when word ~ '^(mq-?)?\d{1,12}$' then regexp_replace(word, '\D', '', 'g')::bigint end;
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin) then
    raise exception 'admins only' using errcode = '42501';
  end if;
  return query select p.student_no, p.full_name, p.last_active, p.created_at, p.is_admin from public.profiles p
    where p.student_no = no or (no is null and position(word in lower(coalesce(p.full_name, ''))) > 0)
      and (not idle or p.last_active is null or p.last_active <= now() - interval '7 days')
    order by case when idle then coalesce(p.last_active, '-infinity') end, p.created_at desc limit 50;
end $$;
