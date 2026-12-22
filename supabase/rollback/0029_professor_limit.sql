grant delete, truncate, references, trigger on public.profiles, public.focus_samples, public.cabinet_positions, public.cloud_imports to authenticated;
grant execute on function public.activity_from_award(), public.activity_from_stats() to public, anon, authenticated;
drop function public.professor_ok();
create or replace function public.rate_ok(act text, max_calls integer, secs integer) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
begin
  if auth.uid() is null then return false; end if;
  delete from public.rate_log where user_id = auth.uid() and at < now() - interval '1 day';
  if (select count(*) from public.rate_log where user_id = auth.uid() and action = act
      and at > now() - make_interval(secs => secs)) >= max_calls then return false; end if;
  insert into public.rate_log (user_id, action) values (auth.uid(), act);
  return true;
end $$;
