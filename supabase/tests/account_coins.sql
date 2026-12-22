-- Checks for 0027_account_coins.sql. Runs in one transaction and rolls back.
begin;
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000c1'), ('00000000-0000-0000-0000-0000000000c2');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
do $$ declare a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); begin
  assert public.coins_sync(a, 500, 0) = 500 and public.coins_sync(a, 500, 0) = 500, 'repeats count once';
  assert public.coins_sync(b, 0, 300) = 200, 'a second device spends the same coins';
  assert public.coins_sync(a, 100, 0) = 200, 'totals never go down';
  begin perform public.coins_sync(a, -1, 0); raise exception 'accepted a negative total'; exception when check_violation then null; end;
  begin perform 1 from public.coin_devices; raise exception 'read the table'; exception when insufficient_privilege then null; end;
  begin
    for i in 1..200 loop perform public.coins_sync(gen_random_uuid(), 0, 0); end loop;
    raise exception 'no device limit';
  exception when raise_exception then assert sqlerrm = 'too many devices', sqlerrm; end;
end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c2","role":"authenticated"}';
do $$ begin assert public.coins_sync(gen_random_uuid(), 7, 0) = 7, 'students do not share coins'; end $$;
reset role;
do $$ begin assert not has_function_privilege('anon', 'public.coins_sync(uuid, bigint, bigint)', 'execute'), 'signed-out call'; end $$;
rollback;
\echo account coins checks passed
