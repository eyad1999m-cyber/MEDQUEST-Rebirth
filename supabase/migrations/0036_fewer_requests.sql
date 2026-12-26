-- One request instead of many, to stay inside the Supabase free plan (5 GB egress a month). Response headers alone
-- are about 1 KB, so the number of requests matters more than their size. Nothing is dropped: the old functions stay
-- for tabs that are still open on the older app. All three run with the caller's own rights and only bundle existing functions.
-- Rollback: supabase/rollback/0036_fewer_requests.sql.

-- Everything behind the bell, and "last active" for friends. Replaces friends, my_teams, my_challenges, my_room_invites,
-- my_deck_shares and a profiles update.
create function public.pulse() returns json
language plpgsql volatile set search_path = '' as $$
begin
  update public.profiles set last_active = now() where id = auth.uid();
  return json_build_object(
    'requests', (select count(*) from public.friends() f where f.state = 'incoming'),
    'teams', (select coalesce(json_agg(t), '[]') from public.my_teams() t),
    -- Long finished challenges make no news (the app keeps news for 7 days).
    'duels', (select coalesce(json_agg(json_build_object('id', c.id, 'metric', c.metric, 'state', c.state, 'other_name', c.other_name,
        'mine', c.mine, 'theirs', c.theirs)), '[]') from public.my_challenges() c where c.state <> 'finished' or c.ends_on > current_date - 30),
    'rooms', (select coalesce(json_agg(r), '[]') from public.my_room_invites() r),
    'decks', (select coalesce(json_agg(d), '[]') from public.my_deck_shares() d));
end $$;

-- The study room page: replaces my_room, room_people and my_timers.
create function public.room_state() returns json
language sql stable set search_path = '' as $$
  select json_build_object(
    'room', (select row_to_json(r) from public.my_room() r limit 1),
    'people', (select coalesce(json_agg(p), '[]') from public.room_people() p),
    'timers', (select coalesce(json_agg(t), '[]') from public.my_timers() t));
$$;

-- The seat heartbeat, answering with the prizes just won: replaces room_heartbeat followed by claim_room_prizes.
create function public.room_beat(my_status text, my_items text[], my_activity text) returns setof text
language plpgsql volatile set search_path = '' as $$
begin
  perform public.room_heartbeat(my_status, my_items, my_activity);
  return query select p.kind from public.claim_room_prizes() p;
end $$;

revoke execute on function public.pulse(), public.room_state(), public.room_beat(text, text[], text) from public, anon;
grant execute on function public.pulse(), public.room_state(), public.room_beat(text, text[], text) to authenticated;
