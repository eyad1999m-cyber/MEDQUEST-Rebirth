-- Run on a local Postgres (local-auth-stub.sql, then the migrations). Rolls back.
begin;
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000a1'), ('00000000-0000-0000-0000-0000000000a2');
do $$
declare n integer := 0;
begin
  perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1"}', true);
  set local role authenticated;
  for i in 1..45 loop if public.professor_ok() then n := n + 1; end if; end loop;
  assert n = 40, 'expected 40, got ' || n;
  perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a2"}', true);
  assert public.professor_ok(), 'another student is not affected';
  begin perform public.rate_ok('professor', 999, 1); assert false, 'rate_ok must stay private'; exception when insufficient_privilege then null; end;
  begin delete from public.profiles; assert false, 'delete must be denied'; exception when insufficient_privilege then null; end;
  update public.profiles set full_name = 'Still works' where id = '00000000-0000-0000-0000-0000000000a2';
  insert into public.player_daily (user_id, day, xp) values ('00000000-0000-0000-0000-0000000000a2', '2026-12-20', 1);
  insert into public.player_daily (user_id, day, xp, level) values ('00000000-0000-0000-0000-0000000000a2', '2026-12-21', 2, 2);
  set local role anon;
  begin perform public.professor_ok(); assert false, 'anon must be denied'; exception when insufficient_privilege then null; end;
  reset role;
  assert (select count(*) from public.activity where user_id = '00000000-0000-0000-0000-0000000000a2') = 1, 'the activity trigger still runs';
end $$;
rollback;
\echo professor limit checks passed
