-- Rollback for 0018_deck_shares.sql.
drop function if exists public.deck_receive(uuid, boolean);
drop function if exists public.my_deck_shares();
drop function if exists public.deck_send(uuid, text, jsonb);
drop table if exists public.deck_shares;
