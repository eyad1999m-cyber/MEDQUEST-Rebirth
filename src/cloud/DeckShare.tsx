import { useContext, useEffect, useState } from "react";
import { Layers, Send, X } from "lucide-react";
import { supabase } from "./client";
import { poke } from "./poke";
import { RequestsContext } from "./requests";
import { putCards, readCards } from "../practice/cards";
import { packDeck, unpackDeck } from "../practice/deckShare";
import { trf } from "../hospital/words";
import { tr } from "../i18n";

type Friend = { id: string; student_no: number; full_name: string | null; state: string };
const reasons = {
  empty: tr("This deck has no cards yet."),
  too_many: "Decks over 500 cards cannot be sent. Send a subdeck instead.",
  too_big: "This deck is too big to send (pictures take space). Send a smaller subdeck.",
  not_friend: "You can only send decks to friends you have not blocked.",
  limit: "Your friend already has several decks waiting. Ask them to accept those first.",
};

/** Pick a friend and send them a copy of a deck (migration 0018). */
export function SendDeck({ deck, close }: { deck: string; close: () => void }) {
  const [friends, setFriends] = useState<Friend[] | null>(null),
    [busy, setBusy] = useState(""),
    [note, setNote] = useState("");
  useEffect(() => {
    supabase?.rpc("friends").then(({ data, error }) => {
      if (error) { setFriends([]); setNote("Could not load your friends. Check your connection and try again."); }
      else setFriends((data as Friend[]).filter((f) => f.state === "friend"));
    });
  }, []);
  async function send(f: Friend) {
    const pack = packDeck(readCards(localStorage), deck);
    if (typeof pack === "string") return setNote(reasons[pack]);
    setBusy(f.id); setNote("");
    const { data, error } = await supabase!.rpc("deck_send", { friend: f.id, deck: pack.deck, payload: pack.cards });
    setBusy("");
    if (error) return setNote("Could not send. Check your connection and try again.");
    if (data === "sent") { poke(f.id); setNote(`Sent! ${f.full_name ?? "Your friend"} will see it in their notifications.`); }
    else setNote(reasons[data as keyof typeof reasons] ?? tr("Could not send."));
  }
  return (
    <section className="pr-card fc-send" aria-label={tr("Send deck to a friend")}>
      <div className="row fc-send-head"><b><Send /> Send “{deck.split("::").at(-1)}” to a friend</b><button className="pr-icon" onClick={close} aria-label={tr("Close")}><X /></button></div>
      <p className="fc-send-note">Your friend gets a copy with all the cards as new. Their changes never touch your deck.</p>
      {friends === null ? <p>{tr("Loading friends…")}</p> : friends.length ? (
        <ul className="fc-friends">
          {friends.map((f) => (
            <li key={f.id}>
              <span><b>{f.full_name ?? tr("Student")}</b><small>MQ-{String(f.student_no).padStart(6, "0")}</small></span>
              <button className="pr-main" disabled={!!busy} onClick={() => send(f)}>{busy === f.id ? "Sending…" : "Send"}</button>
            </li>
          ))}
        </ul>
      ) : <p>No friends yet. Add friends from the Friends page first.</p>}
      {note && <p role="status" className="fc-send-status">{note}</p>}
    </section>
  );
}

/** Decks friends sent me: accept to add a copy to my flashcards, or decline. */
export function IncomingDecks() {
  const { decks, refresh } = useContext(RequestsContext),
    [busy, setBusy] = useState(""),
    [note, setNote] = useState("");
  if (!decks.length && !note) return null;
  async function accept(d: (typeof decks)[number]) {
    setBusy(d.id); setNote("");
    const { data, error } = await supabase!.rpc("deck_receive", { share: d.id, accept: true });
    const cards = error ? [] : unpackDeck(data, d.deck_name, d.sender_name);
    // The row stays on the server until the cards are saved here, so a full browser loses nothing.
    if (!cards.length || !putCards(localStorage, cards)) setNote(error ? tr("Could not reach the server. Try again.") : cards.length ? "Your browser storage is full, so the deck was not added." : tr("This deck is no longer available."));
    else { await supabase!.rpc("deck_receive", { share: d.id, accept: false }); setNote(`Added “${cards[0].subject.split("::")[0]}” with ${cards.length} ${cards.length === 1 ? "card" : "cards"}.`); }
    setBusy(""); refresh();
  }
  async function decline(d: (typeof decks)[number]) {
    setBusy(d.id);
    await supabase!.rpc("deck_receive", { share: d.id, accept: false });
    setBusy(""); refresh();
  }
  return (
    <section className="pr-card fc-incoming" aria-label={tr("Decks from friends")}>
      {decks.map((d) => (
        <div key={d.id} className="fc-incoming-row">
          <span className="pr-emblem"><Layers /></span>
          <span><b>{trf("{who} sent you a deck", { who: d.sender_name })}</b><small><span data-own dir="auto">{d.deck_name}</span> · {d.card_count}</small></span>
          <button className="pr-main" disabled={busy === d.id} onClick={() => accept(d)}>{tr("Accept")}</button>
          <button className="pr-ghost" disabled={busy === d.id} onClick={() => decline(d)}>{tr("Decline")}</button>
        </div>
      ))}
      {note && <p role="status" className="fc-send-status">{note}</p>}
    </section>
  );
}
