-- Checks for 0018_deck_shares.sql. Runs in one transaction and rolls back.
begin;
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000e1'), ('00000000-0000-0000-0000-0000000000e2'), ('00000000-0000-0000-0000-0000000000e3');
update public.profiles set full_name = 'D ' || right(id::text, 2), gender = 'male', academic_year = 1 where id::text like '%0000000000e_';
insert into public.friendships (requester, addressee, accepted_at) values ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000e2', now());
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}';
do $$ declare c jsonb := '[{"front":"Q1","back":"A1"},{"front":"Q2","back":"A2"}]'; begin
  assert public.deck_send('00000000-0000-0000-0000-0000000000e3', 'Endocrine', c) = 'not_friend', 'friends only';
  assert public.deck_send('00000000-0000-0000-0000-0000000000e2', 'Endocrine', c) = 'sent', 'sent';
  assert public.deck_send('00000000-0000-0000-0000-0000000000e2', 'Endocrine 2', c) = 'sent', 'second';
  assert public.deck_send('00000000-0000-0000-0000-0000000000e2', 'Endocrine 3', c) = 'sent', 'third';
  assert public.deck_send('00000000-0000-0000-0000-0000000000e2', 'Endocrine 4', c) = 'limit', 'three waiting per friend';
end $$;
do $$ begin
  perform public.deck_send('00000000-0000-0000-0000-0000000000e2', 'Empty', '[]');
  assert false, 'empty deck refused';
exception when raise_exception then null;
end $$;
do $$ begin
  begin perform * from public.deck_shares; assert false, 'table closed';
  exception when insufficient_privilege then null; end;
end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e3","role":"authenticated"}';
do $$ begin
  assert not exists (select 1 from public.my_deck_shares()), 'outsider sees nothing';
end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e2","role":"authenticated"}';
do $$ declare s uuid; got jsonb; begin
  assert (select count(*) from public.my_deck_shares()) = 3, 'three waiting';
  assert (select sender_name from public.my_deck_shares() limit 1) = 'D e1', 'sender named';
  select id into s from public.my_deck_shares() where deck_name = 'Endocrine';
  got := public.deck_receive(s, true);
  assert jsonb_array_length(got) = 2, 'cards handed over';
  assert (select count(*) from public.my_deck_shares()) = 3, 'accepting keeps the row until the app confirms';
  assert public.deck_receive(s, false) is null, 'confirm deletes';
  select id into s from public.my_deck_shares() where deck_name = 'Endocrine 2';
  assert public.deck_receive(s, false) is null, 'decline returns nothing';
  assert (select count(*) from public.my_deck_shares()) = 1, 'both rows gone';
  assert public.deck_receive(s, true) is null, 'a deleted share returns nothing';
end $$;
-- A blocked sender's deck disappears from my list, and I can no longer be sent one.
do $$ begin
  perform public.block_student('00000000-0000-0000-0000-0000000000e1');
  assert not exists (select 1 from public.my_deck_shares()), 'blocked sender hidden';
end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}';
do $$ begin
  assert public.deck_send('00000000-0000-0000-0000-0000000000e2', 'Again', '[{"front":"a","back":"b"}]') = 'not_friend', 'blocked: cannot send';
end $$;
reset role;
select 'deck share checks passed' as result;
rollback;
