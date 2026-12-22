-- Checks for 0011_leaderboard_rewards.sql. Runs in one transaction and rolls back.
begin;
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000c1'), ('00000000-0000-0000-0000-0000000000c2');
update public.profiles set full_name = 'R ' || right(id::text, 2), gender = 'male', academic_year = 1 where id::text like '%0000000000c_';
-- Last week: c1 gains 500, c2 gains 200. Last month both had a big gain too.
insert into public.player_daily (user_id, day, xp) values
  ('00000000-0000-0000-0000-0000000000c1', current_date - 70, 100),
  ('00000000-0000-0000-0000-0000000000c1', current_date - ((extract(dow from current_date)::int + 1) % 7) - 3, 600),
  ('00000000-0000-0000-0000-0000000000c2', current_date - 70, 100),
  ('00000000-0000-0000-0000-0000000000c2', current_date - ((extract(dow from current_date)::int + 1) % 7) - 3, 300);
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
do $$ declare w record; begin
  select * into w from public.claim_leaderboard_awards() where kind = 'week';
  assert w.rank = 1 and w.coins = 1000 and w.pills = 10, 'weekly #1 prize';
  assert not exists (select 1 from public.claim_leaderboard_awards()), 'second claim gives nothing';
end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c2","role":"authenticated"}';
do $$ begin
  assert (select coins from public.claim_leaderboard_awards() where kind = 'week') = 700, 'weekly #2 prize';
end $$;
do $$ begin
  begin perform * from public.leaderboard_awards; assert false, 'awards table closed';
  exception when insufficient_privilege then null; end;
  begin perform * from public.period_ranks(current_date - 7, current_date); assert false, 'period_ranks closed';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
select 'leaderboard rewards checks passed' as result;
rollback;
