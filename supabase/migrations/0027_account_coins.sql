-- One coin balance per student, on every device. Each device keeps two totals that only go up (earned, spent);
-- the balance is the sum over the student's devices, so syncing twice or working offline never counts coins twice.
-- Coins are still counted in the browser, so they are for play only and must not buy anything of real value.
-- Apply after 0026. Rollback: supabase/rollback/0027_account_coins.sql.
create table public.coin_devices (
  user_id uuid not null references public.profiles (id) on delete cascade,
  device uuid not null,
  earned bigint not null check (earned between 0 and 1000000000),
  spent bigint not null check (spent between 0 and 1000000000),
  updated_at timestamptz not null default now(),
  primary key (user_id, device)
);
alter table public.coin_devices enable row level security; -- no policies: only coins_sync() reads and writes it
revoke all on public.coin_devices from anon, authenticated;

-- Saves this device's totals and returns the balance of all the student's devices together.
create function public.coins_sync(my_device uuid, my_earned bigint, my_spent bigint) returns bigint
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'sign in first'; end if;
  if (select count(*) from public.coin_devices where user_id = me) >= 200
    and not exists (select 1 from public.coin_devices where user_id = me and device = my_device)
  then raise exception 'too many devices'; end if;
  insert into public.coin_devices as c (user_id, device, earned, spent) values (me, my_device, my_earned, my_spent)
  on conflict (user_id, device) do update
    set earned = greatest(c.earned, excluded.earned), spent = greatest(c.spent, excluded.spent), updated_at = now();
  return (select sum(earned) - sum(spent) from public.coin_devices where user_id = me)::bigint;
end $$;
revoke execute on function public.coins_sync(uuid, bigint, bigint) from public, anon;
grant execute on function public.coins_sync(uuid, bigint, bigint) to authenticated;
