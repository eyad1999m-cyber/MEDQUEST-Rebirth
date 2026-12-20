-- MEDQUEST deck sharing: a student sends one of their flashcard decks to a friend.
-- Apply after 0015_challenges.sql (0016 study rooms, 0017 may come first). Rollback: supabase/rollback/0018_deck_shares.sql.
-- The deck waits here until the friend accepts or declines; accepting hands the cards to the friend's device
-- and the row is deleted, so nothing stays on the server. Only the RPCs below can reach the table.
create table public.deck_shares (
  id uuid primary key default gen_random_uuid(),
  sender uuid not null references public.profiles (id) on delete cascade,
  recipient uuid not null references public.profiles (id) on delete cascade,
  deck_name text not null check (length(btrim(deck_name)) between 1 and 200),
  card_count int not null check (card_count between 1 and 500),
  cards jsonb not null check (jsonb_typeof(cards) = 'array'),
  sent_at timestamptz not null default now()
);
create index deck_shares_recipient on public.deck_shares (recipient, sent_at desc);
alter table public.deck_shares enable row level security;
revoke all on public.deck_shares from public, anon, authenticated;

-- Send a deck to a friend. Returns 'sent', 'not_friend', 'limit' (too many waiting) or 'too_big' (over 500 cards or 4 MB).
create function public.deck_send(friend uuid, deck text, payload jsonb) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare n int;
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  if jsonb_typeof(payload) <> 'array' or length(btrim(coalesce(deck, ''))) not between 1 and 200 then raise exception 'bad deck'; end if;
  if not exists (select 1 from public.friendships f where f.accepted_at is not null
      and ((f.requester = auth.uid() and f.addressee = friend) or (f.addressee = auth.uid() and f.requester = friend)))
    or public.is_blocked(auth.uid(), friend) then return 'not_friend'; end if;
  n := jsonb_array_length(payload);
  if n < 1 then raise exception 'empty deck'; end if;
  if n > 500 or octet_length(payload::text) > 4000000 then return 'too_big'; end if;
  delete from public.deck_shares where sent_at < now() - interval '30 days'; -- unanswered decks expire
  if (select count(*) from public.deck_shares where sender = auth.uid() and recipient = friend) >= 3
    or (select count(*) from public.deck_shares where recipient = friend) >= 20 then return 'limit'; end if;
  insert into public.deck_shares (sender, recipient, deck_name, card_count, cards)
  values (auth.uid(), friend, btrim(deck), n, payload);
  return 'sent';
end $$;

-- Decks waiting for me (without their cards).
create function public.my_deck_shares()
returns table (id uuid, deck_name text, card_count int, sender_name text, sent_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select d.id, d.deck_name, d.card_count, coalesce(p.full_name, 'A friend'), d.sent_at
  from public.deck_shares d join public.profiles p on p.id = d.sender
  where d.recipient = auth.uid() and not public.is_blocked(auth.uid(), d.sender)
  order by d.sent_at desc;
$$;

-- accept = true returns the cards and keeps the row, so a full browser storage loses nothing;
-- the app then calls this again with accept = false to delete it. accept = false (decline or done) deletes it and returns null.
create function public.deck_receive(share uuid, accept boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare got jsonb;
begin
  if accept then
    select d.cards into got from public.deck_shares d where d.id = share and d.recipient = auth.uid() and not public.is_blocked(auth.uid(), d.sender);
    return got;
  end if;
  delete from public.deck_shares where id = share and recipient = auth.uid();
  return null;
end $$;

revoke execute on function public.deck_send(uuid, text, jsonb), public.my_deck_shares(), public.deck_receive(uuid, boolean) from public, anon;
grant execute on function public.deck_send(uuid, text, jsonb), public.my_deck_shares(), public.deck_receive(uuid, boolean) to authenticated;
