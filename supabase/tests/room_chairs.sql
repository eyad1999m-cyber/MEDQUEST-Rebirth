-- Checks for 0019_room_chairs.sql. Runs in one transaction and rolls back.
begin;
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000d1');
update public.profiles set full_name = 'Chair', gender = 'male', academic_year = 1 where id = '00000000-0000-0000-0000-0000000000d1';
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}';
do $$ begin
  perform public.room_create('Chairs', true);
  perform public.room_heartbeat('focus', array['laptop-basic','lamp-basic','pet-owl','chair-cafe']);
  assert (select items = array['laptop-basic','lamp-basic','pet-owl','chair-cafe'] from public.room_people() where me), 'four items with a chair';
end $$;
do $$ begin
  begin perform public.room_heartbeat('focus', array['laptop-basic','lamp-basic','pet-owl','chair-cafe','books-basic']); assert false, 'five items accepted';
  exception when check_violation then null; end;
  begin perform public.room_heartbeat('focus', array['chair-gold']); assert false, 'unknown chair accepted';
  exception when check_violation then null; end;
end $$;
reset role;
select 'room chair checks passed' as result;
rollback;
