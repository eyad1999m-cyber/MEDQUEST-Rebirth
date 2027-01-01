// Sending a flashcard deck to a friend: what leaves this device and what the friend gets.
// Pure functions; the Supabase calls live in src/cloud/DeckShare.tsx.
import { cleanCard, newCardId, pick, SEP, type Card } from "./cards.ts";

export const MAX_CARDS = 500, MAX_BYTES = 3_500_000;
/** A card as it travels: content only, no schedule. `path` is its subdeck inside the sent deck ("" = the deck itself). */
export type SharedCard = { path: string; lecture: string; front: string; back: string; frontImage?: string; backImage?: string; highlights: string[] };

/** The deck's cards (with its subdecks) ready to send, or the reason it cannot go. */
export function packDeck(cards: Card[], deck: string): { deck: string; cards: SharedCard[] } | "empty" | "too_many" | "too_big" {
  const list = pick(cards, deck);
  if (!list.length) return "empty";
  if (list.length > MAX_CARDS) return "too_many";
  const out = list.map((c): SharedCard => ({
    path: c.subject.length > deck.length ? c.subject.slice(deck.length + SEP.length) : "",
    lecture: c.lecture, front: c.front, back: c.back, highlights: c.highlights,
    ...(c.frontImage ? { frontImage: c.frontImage } : {}), ...(c.backImage ? { backImage: c.backImage } : {}),
  }));
  if (JSON.stringify(out).length > MAX_BYTES) return "too_big";
  return { deck: deck.split(SEP).at(-1)!, cards: out };
}

/** Cards for the receiver: a fresh copy named "<deck> (from <sender>)", all new, so nothing of the sender's progress comes along. */
export function unpackDeck(raw: unknown, deck: string, sender: string, now = Date.now()): Card[] {
  if (!Array.isArray(raw)) return [];
  const root = `${deck.replaceAll(SEP, " ").trim()} (from ${sender})`.slice(0, 150);
  return raw.flatMap((r: Partial<SharedCard>) => {
    const path = typeof r?.path === "string" ? r.path.split(SEP).map(x => x.trim()).filter(Boolean).join(SEP) : "";
    const card = cleanCard({ id: newCardId(), subject: path ? root + SEP + path : root, lecture: r?.lecture, front: r?.front, back: r?.back,
      frontImage: r?.frontImage, backImage: r?.backImage, highlights: r?.highlights, created: now, due: now, interval: 0, reps: 0 }, now);
    return card ? [card] : [];
  });
}
