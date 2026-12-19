// Flashcards, saved on this device. Cards come from the Reader (select text, "Card front" / "Card back") or are typed in Practice.
// Scheduling is Anki-like with four fixed answers; Practice gives no XP or coins.
export type Card = {
  id: string; subject: string; lecture: string; front: string; back: string;
  /** Where it came from, when made in the Reader. */
  file?: string; page?: number;
  /** When it is next due (ms) and the gap that was just scheduled (minutes). */
  due: number; interval: number; reps: number; created: number;
};
export type Grade = "again" | "hard" | "good" | "easy";
export const grades: Grade[] = ["again", "hard", "good", "easy"];
type Store = Pick<Storage, "getItem" | "setItem">;
const KEY = "medquest.flashcards.v1";
/** Fired on window when cards change, so open Practice and Reader views stay in step. */
export const CARDS_EVENT = "medquest:cards";
const DAY = 1440;

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
export const newCardId = () => "C-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
/** A clean card, or null when it is not usable. */
export function cleanCard(c: Partial<Card>, now = Date.now()): Card | null {
  const front = text(c.front, 2000), back = text(c.back, 3000), subject = text(c.subject, 60);
  if (!front || !back || !subject) return null;
  const num = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : d);
  return {
    id: text(c.id, 40) || newCardId(), subject, lecture: text(c.lecture, 120), front, back,
    ...(text(c.file, 200) ? { file: text(c.file, 200) } : {}), ...(Number.isInteger(c.page) && c.page! > 0 ? { page: c.page } : {}),
    created: num(c.created, now), due: num(c.due, now), interval: num(c.interval, 0), reps: Math.floor(num(c.reps, 0)),
  };
}
export function readCards(storage: Pick<Storage, "getItem">): Card[] {
  try {
    const raw = JSON.parse(storage.getItem(KEY) ?? "[]");
    return Array.isArray(raw) ? raw.flatMap(c => cleanCard(c) ?? []) : [];
  } catch { return []; }
}
function save(storage: Store, cards: Card[]) {
  try { storage.setItem(KEY, JSON.stringify(cards)); } catch { return false; }
  if (typeof window !== "undefined") window.dispatchEvent(new Event(CARDS_EVENT));
  return true;
}
/** Adds a card (or replaces one with the same id). False when it is invalid or storage is full. */
export function putCard(storage: Store, c: Partial<Card>) {
  const card = cleanCard(c), all = readCards(storage), at = card ? all.findIndex(x => x.id === card.id) : -1;
  if (!card) return false;
  if (at < 0) all.push(card); else all[at] = card; // an edit keeps its place
  return save(storage, all);
}
export const removeCard = (storage: Store, id: string) => save(storage, readCards(storage).filter(c => c.id !== id));

// A deck is a card's "subject" under a name the student picks. Empty decks are remembered here; decks with cards need no entry.
const DECKS = "medquest.flashcards.decks.v1";
export function readDeckNames(storage: Pick<Storage, "getItem">): string[] {
  try { const raw = JSON.parse(storage.getItem(DECKS) ?? "[]"); return Array.isArray(raw) ? raw.flatMap(n => text(n, 60) || []) : []; } catch { return []; }
}
const sameName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
function saveDecks(storage: Store, names: string[]) {
  try { storage.setItem(DECKS, JSON.stringify(names)); } catch { return false; }
  if (typeof window !== "undefined") window.dispatchEvent(new Event(CARDS_EVENT));
  return true;
}
/** Makes an empty deck. False when the name is empty or already used. */
export function addDeck(storage: Store, name: string) {
  const n = text(name, 60), names = readDeckNames(storage);
  if (!n || names.some(x => sameName(x, n)) || readCards(storage).some(c => sameName(c.subject, n))) return false;
  return saveDecks(storage, [...names, n]);
}
/** Renames a deck, moving its cards. Renaming onto another deck merges them. */
export function renameDeck(storage: Store, from: string, to: string) {
  const n = text(to, 60);
  if (!n) return false;
  const names = readDeckNames(storage).filter(x => !sameName(x, from) && !sameName(x, n)).concat(n);
  const ok = save(storage, readCards(storage).map(c => (sameName(c.subject, from) ? { ...c, subject: n } : c)));
  return ok && saveDecks(storage, names);
}
/** Deletes a deck and its cards. */
export function deleteDeck(storage: Store, name: string) {
  const ok = save(storage, readCards(storage).filter(c => !sameName(c.subject, name)));
  return ok && saveDecks(storage, readDeckNames(storage).filter(x => !sameName(x, name)));
}

/** Minutes until the card is due again after this answer. A card still in its first steps has interval below one day. */
export function nextInterval(c: Pick<Card, "interval">, g: Grade): number {
  const days = (x: number) => Math.max(1, Math.round(x / DAY)) * DAY;
  if (g === "again") return 1;
  if (g === "hard") return c.interval < DAY ? 10 : days(c.interval * 1.2);
  if (g === "good") return c.interval < DAY ? DAY : days(c.interval * 2);
  return c.interval < DAY ? 3 * DAY : Math.max(3 * DAY, days(c.interval * 3));
}
export function rate(c: Card, g: Grade, now = Date.now()): Card {
  const interval = nextInterval(c, g);
  return { ...c, interval, due: now + interval * 60_000, reps: c.reps + 1 };
}
export function intervalLabel(minutes: number) {
  if (minutes < 60) return minutes + "m";
  if (minutes < DAY) return Math.round(minutes / 60) + "h";
  return Math.round(minutes / DAY) + "d";
}
export const isDue = (c: Card, now = Date.now()) => c.due <= now;
export const isNew = (c: Card) => c.reps === 0;

/** Subjects A–Z with their lectures A–Z (no lecture = ""), each with total and due counts. */
export function decks(cards: Card[], now = Date.now(), empty: string[] = []) {
  const subjects = new Map<string, { subject: string; total: number; due: number; lectures: Map<string, { lecture: string; total: number; due: number }> }>();
  for (const c of cards) {
    const s = subjects.get(c.subject.toLowerCase()) ?? { subject: c.subject, total: 0, due: 0, lectures: new Map() };
    subjects.set(c.subject.toLowerCase(), s);
    const l = s.lectures.get(c.lecture.toLowerCase()) ?? { lecture: c.lecture, total: 0, due: 0 };
    s.lectures.set(c.lecture.toLowerCase(), l);
    for (const x of [s, l]) { x.total++; if (isDue(c, now)) x.due++; }
  }
  for (const name of empty) if (!subjects.has(name.toLowerCase())) subjects.set(name.toLowerCase(), { subject: name, total: 0, due: 0, lectures: new Map() });
  const az = (a: string, b: string) => a.localeCompare(b);
  return [...subjects.values()].sort((a, b) => az(a.subject, b.subject)).map(s => ({ ...s, lectures: [...s.lectures.values()].sort((a, b) => az(a.lecture, b.lecture)) }));
}
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
/** Cards of a subject ("" = all) and a lecture ("" = all lectures; "-" = cards with no lecture). */
export const pick = (cards: Card[], subject: string, lecture = "") =>
  cards.filter(c => (!subject || same(c.subject, subject)) && (!lecture || (lecture === "-" ? !c.lecture : same(c.lecture, lecture))));
