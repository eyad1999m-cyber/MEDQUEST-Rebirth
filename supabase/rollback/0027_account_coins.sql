-- Removes the shared balance. Each device keeps the coins it counted itself.
drop function if exists public.coins_sync(uuid, bigint, bigint);
drop table if exists public.coin_devices;
