import { markGone, unmarkGone } from "../cloud/syncGone.ts";
// Flashcards, saved on this device. Cards come from the Reader (select text, "Card front" / "Card back") or are typed in Practice.
// Scheduling is Anki's, with its four answers; Practice gives no XP or coins.
export type Card = {
  id: string; subject: string; lecture: string; front: string; back: string;
  /** Pictures (small JPEG data URLs) and the passages highlighted in the text, like Practice questions. */
  frontImage?: string; backImage?: string; highlights: string[];
  /** Where it came from, when made in the Reader. */
  file?: string; page?: number;
  /** When it is next due (ms) and the gap that was just scheduled (minutes). */
  due: number; interval: number; reps: number; created: number;
  /** As in Anki: how fast the gaps grow (2.5 at first), the learning step, and the days a forgotten card returns to. */
  ease?: number; step?: number; relearn?: number;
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
  const front = text(c.front, 2000), back = text(c.back, 3000), subject = text(c.subject, 200);
  const img = (v: unknown) => (typeof v === "string" && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v) && v.length <= 400_000 ? v : undefined);
  const frontImage = img(c.frontImage), backImage = img(c.backImage);
  if ((!front && !frontImage) || (!back && !backImage) || !subject) return null;
  const highlights = Array.isArray(c.highlights) ? [...new Set(c.highlights.map(h => text(h, 300)).filter(Boolean))].slice(0, 30) : [];
  const num = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : d);
  return {
    id: text(c.id, 40) || newCardId(), subject, lecture: text(c.lecture, 120), front, back, highlights,
    ...(frontImage ? { frontImage } : {}), ...(backImage ? { backImage } : {}),
    ...(text(c.file, 200) ? { file: text(c.file, 200) } : {}), ...(Number.isInteger(c.page) && c.page! > 0 ? { page: c.page } : {}),
    created: num(c.created, now), due: num(c.due, now), interval: num(c.interval, 0), reps: Math.floor(num(c.reps, 0)),
    ...(num(c.ease, 0) ? { ease: c.ease } : {}), ...(num(c.step, 0) ? { step: c.step } : {}), ...(num(c.relearn, 0) ? { relearn: c.relearn } : {}),
  };
}
export function readCards(storage: Pick<Storage, "getItem">): Card[] {
  try {
    const raw = JSON.parse(storage.getItem(KEY) ?? "[]");
    return Array.isArray(raw) ? raw.flatMap(c => cleanCard(c) ?? []) : [];
  } catch { return []; }
}
export const writeCards = (storage: Store, cards: Card[]) => save(storage, cards);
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
/** Adds many cards with one save (a received deck). False when storage is full. */
export const putCards = (storage: Store, list: Card[]) => save(storage, [...readCards(storage), ...list]);
export function removeCard(storage: Store, id: string) {
  const cards = readCards(storage), gone = cards.filter(c => c.id === id);
  markGone(storage, "card", [id]);
  const ok = save(storage, cards.filter(c => c.id !== id));
  if (ok && gone.length) toBin(storage, gone[0].front, gone, []);
  return ok;
}

// What was deleted waits in the bin, on this device, until it is restored or deleted for good.
const BIN = "medquest.flashcards.bin.v1";
export type Binned = { at: number; name: string; cards: Card[]; decks: string[] };
export function readBin(storage: Pick<Storage, "getItem">): Binned[] {
  try { const raw = JSON.parse(storage.getItem(BIN) ?? "[]"); return Array.isArray(raw) ? raw.filter(e => e && Array.isArray(e.cards) && Array.isArray(e.decks)) : []; } catch { return []; }
}
function writeBin(storage: Store, bin: Binned[]) {
  try { storage.setItem(BIN, JSON.stringify(bin)); } catch { return false; } // full: the delete still happened, there is just no copy
  if (typeof window !== "undefined") window.dispatchEvent(new Event(CARDS_EVENT));
  return true;
}
const toBin = (storage: Store, name: string, cards: Card[], decks: string[]) => writeBin(storage, [{ at: Date.now(), name: name.slice(0, 80), cards, decks }, ...readBin(storage)]);
/** Deletes one bin entry for good. */
export const emptyBin = (storage: Store, at: number) => writeBin(storage, readBin(storage).filter(e => e.at !== at));
export function restoreBin(storage: Store, at: number) {
  const entry = readBin(storage).find(e => e.at === at);
  if (!entry) return false;
  const cards = readCards(storage), have = new Set(cards.map(c => c.id)), names = readDeckNames(storage);
  if (!save(storage, [...cards, ...entry.cards.filter(c => !have.has(c.id))])) return false;
  if (!saveDecks(storage, [...names, ...entry.decks.filter(d => !names.some(n => sameName(n, d)))])) return false;
  unmarkGone(storage, "card", entry.cards.map(c => c.id));
  unmarkGone(storage, "deck", entry.decks);
  return emptyBin(storage, at);
}

// A deck is a card's "subject" under a name the student picks. Empty decks are remembered here; decks with cards need no entry.
const DECKS = "medquest.flashcards.decks.v1", LAST_DECK = "medquest.flashcards.lastdeck";
export function readDeckNames(storage: Pick<Storage, "getItem">): string[] {
  try { const raw = JSON.parse(storage.getItem(DECKS) ?? "[]"); return Array.isArray(raw) ? raw.flatMap(n => text(n, 200) || []) : []; } catch { return []; }
}
const sameName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
/** Decks nest with "::" like Anki ("endocrine::ADH"). A deck holds its own cards and those of its subdecks. */
export const SEP = "::";
const inDeck = (name: string, deck: string) => sameName(name, deck) || name.toLowerCase().startsWith(deck.toLowerCase() + SEP);
export const writeDeckNames = (storage: Store, names: string[]) => saveDecks(storage, names);
function saveDecks(storage: Store, names: string[]) {
  try { storage.setItem(DECKS, JSON.stringify(names)); } catch { return false; }
  if (typeof window !== "undefined") window.dispatchEvent(new Event(CARDS_EVENT));
  return true;
}
/** Makes an empty deck. False when the name is empty or already used. */
export function addDeck(storage: Store, name: string) {
  const n = text(name, 200), names = readDeckNames(storage);
  if (!n || names.some(x => sameName(x, n)) || readCards(storage).some(c => sameName(c.subject, n))) return false;
  return saveDecks(storage, [...names, n]);
}
/** Renames a deck and its subdecks, moving their cards. Renaming onto another deck merges them. */
export function renameDeck(storage: Store, from: string, to: string) {
  const n = text(to, 200);
  if (!n) return false;
  const move = (x: string) => (inDeck(x, from) ? n + x.slice(from.length) : x);
  markGone(storage, "deck", readDeckNames(storage).filter(x => inDeck(x, from)));
  const names = [...new Set(readDeckNames(storage).map(move).concat(n))];
  const ok = save(storage, readCards(storage).map(c => ({ ...c, subject: move(c.subject) })));
  const last = storage.getItem(LAST_DECK); // the Reader's next card follows the deck to its new name
  if (ok && last && inDeck(last, from)) try { storage.setItem(LAST_DECK, move(last)); } catch { /* full: the Reader asks again */ }
  return ok && saveDecks(storage, names);
}
/** Removes a group's name only: what is inside moves up one level (cards lying directly in a top group go to Unsorted). */
export function ungroup(storage: Store, path: string) {
  const up = groupOf(path), names = readDeckNames(storage);
  const move = (x: string) => sameName(x, path) ? up || "Unsorted" : inDeck(x, path) ? (up ? up + SEP : "") + x.slice(path.length + SEP.length) : x;
  markGone(storage, "deck", names.filter(x => inDeck(x, path)));
  const ok = save(storage, readCards(storage).map(c => ({ ...c, subject: move(c.subject) })));
  const last = storage.getItem(LAST_DECK);
  if (ok && last && inDeck(last, path)) try { storage.setItem(LAST_DECK, move(last)); } catch { /* full: the Reader asks again */ }
  return ok && saveDecks(storage, [...new Set(names.filter(x => !sameName(x, path)).map(move))]);
}
/** A deck's last name and the group it sits in ("" = none). */
export const leafOf = (path: string) => path.split(SEP).at(-1)!;
export const groupOf = (path: string) => path.split(SEP).slice(0, -1).join(SEP);
/** Every deck path in use, groups included. */
const allPaths = (storage: Pick<Storage, "getItem">) => {
  const list: string[] = [], walk = (n: DeckNode) => { list.push(n.path); n.children.forEach(walk); };
  deckTree(readCards(storage), 0, readDeckNames(storage)).forEach(walk);
  return list;
};
/** Puts a deck (with its subdecks) inside a group, or takes it out with "". Never merges: false when the name is taken there, it is its own group, or the browser is full. */
export function moveDeck(storage: Store, path: string, group: string) {
  const to = (group ? group + SEP : "") + leafOf(path), paths = allPaths(storage), from = groupOf(path);
  if ((group && inDeck(group, path)) || paths.some(p => sameName(p, to))) return false;
  if (paths.some(p => inDeck(p, path) && to.length + p.length - path.length > 200)) return false; // the length a card keeps
  // Both groups stay in the list even with nothing left in them.
  const names = readDeckNames(storage), keep = [group, from].filter(g => g && !names.some(n => sameName(n, g)));
  return (!keep.length || saveDecks(storage, [...names, ...keep])) && renameDeck(storage, path, to);
}
/** The deck a book or the Study Plan means by a plain name: itself, or the one now inside a group. */
export function findDeck(storage: Pick<Storage, "getItem">, name: string) {
  const paths = allPaths(storage);
  return paths.find(p => sameName(p, name)) ?? paths.find(p => sameName(leafOf(p), name)) ?? name;
}
/** Deletes a deck, its subdecks and their cards. */
export function deleteDeck(storage: Store, name: string) {
  const cards = readCards(storage).filter(c => inDeck(c.subject, name)), decks = readDeckNames(storage).filter(x => inDeck(x, name));
  markGone(storage, "card", cards.map(c => c.id));
  markGone(storage, "deck", decks);
  const ok = save(storage, readCards(storage).filter(c => !inDeck(c.subject, name)));
  const done = ok && saveDecks(storage, readDeckNames(storage).filter(x => !inDeck(x, name)));
  if (done) toBin(storage, name, cards, decks.length ? decks : [name]);
  return done;
}

// Anki's default scheduler (SM-2, FSRS off), with its default deck options: learning steps 1m and 10m, one relearning
// step of 10m, graduating 1d, easy 3d (Anki: 4d), ease 250%, hard 120%, easy bonus 130%, a lapse starts again from 1d.
const START_EASE = 2.5, MIN_EASE = 1.3, MAX_DAYS = 36_500;
/** A day starts at 4 in the morning, as in Anki. */
const dayStart = (t: number) => { const d = new Date(t - 4 * 3_600_000); d.setHours(4, 0, 0, 0); return d.getTime(); };
/** Anki's fuzz: a long gap moves a little, so cards answered together do not all come back together. `r` null = none. */
function fuzzed(x: number, min: number, r: number | null) {
  const clamp = (n: number) => Math.min(MAX_DAYS, Math.max(min, n));
  if (r === null) return clamp(Math.round(x));
  const span = (from: number, to: number) => Math.max(0, Math.min(clamp(x), to) - from);
  const delta = clamp(x) < 2.5 ? 0 : 1 + 0.15 * span(2.5, 7) + 0.1 * span(7, 20) + 0.05 * span(20, Infinity);
  const low = clamp(Math.round(clamp(x) - delta));
  let high = clamp(Math.round(clamp(x) + delta));
  if (high === low && high > 2 && high < MAX_DAYS) high = low + 1;
  return Math.floor(low + r * (1 + high - low));
}
/** The same number for the same card at the same answer, so the button shows exactly what pressing it does. */
const fuzzOf = (c: Card) => { let h = 2166136261; for (const ch of c.id + ":" + c.reps) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return (h >>> 0) / 2 ** 32; };

/** What this answer does to the card: the gap (minutes), when it is due, its ease and where it is in the steps. */
export function schedule(c: Card, g: Grade, now = Date.now(), r: number | null = fuzzOf(c)) {
  const ease = c.ease ?? START_EASE;
  const step = (minutes: number, more: Partial<Card>) => ({ ease, step: 0, relearn: 0, ...more, interval: minutes, due: now + minutes * 60_000 });
  const review = (days: number, e = ease) => ({ ease: e, step: 0, relearn: 0, interval: days * DAY, due: dayStart(now) + days * DAY * 60_000 });
  if (c.reps > 0 && c.interval >= DAY) {
    const iv = Math.round(c.interval / DAY), late = Math.max(0, Math.round((dayStart(now) - dayStart(c.due)) / (DAY * 60_000)));
    if (g === "again") return step(10, { ease: Math.max(MIN_EASE, ease - 0.2), relearn: 1 });
    const hard = fuzzed(iv * 1.2, iv + 1, r), good = fuzzed((iv + late / 2) * ease, hard + 1, r);
    return g === "hard" ? review(hard, Math.max(MIN_EASE, ease - 0.15)) : g === "good" ? review(good) : review(fuzzed((iv + late) * ease * 1.3, good + 1, r), ease + 0.15);
  }
  if (c.relearn) return g === "again" ? step(10, { relearn: c.relearn }) : g === "hard" ? step(15, { relearn: c.relearn }) : review(c.relearn + (g === "easy" ? 1 : 0));
  const at = c.reps === 0 ? 0 : c.step ?? (c.interval >= 10 ? 1 : 0);
  if (g === "again") return step(1, {});
  if (g === "hard") return step(at ? 10 : 5.5, { step: at });
  if (g === "good") return at ? review(fuzzed(1, 1, r), START_EASE) : step(10, { step: 1 });
  return review(3, START_EASE); // the owner's choice (Anki says 4), with no fuzz
}
export const rate = (c: Card, g: Grade, now = Date.now()): Card => ({ ...c, ...schedule(c, g, now), reps: c.reps + 1 });
/** As on Anki's buttons: "<10m", "4d", "2.3mo", "1.1y". */
export function intervalLabel(minutes: number) {
  if (minutes < 60) return "<" + Math.ceil(minutes) + "m";
  if (minutes < DAY) return Math.round(minutes / 60) + "h";
  const days = Math.round(minutes / DAY), one = (x: number) => Math.round(x * 10) / 10;
  return days < 30 ? days + "d" : days < 365 ? one(days / 30) + "mo" : one(days / 365) + "y";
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
const same = sameName;
/** Cards of a deck (and its subdecks) ("" = all) and a lecture ("" = all lectures; "-" = cards with no lecture). */
export const pick = (cards: Card[], subject: string, lecture = "") =>
  cards.filter(c => (!subject || inDeck(c.subject, subject)) && (!lecture || (lecture === "-" ? !c.lecture : same(c.lecture, lecture))));

/** As in Anki, a card still in its steps may be shown this early when there is nothing else. */
export const LEARN_AHEAD = 20 * 60_000;
/** Anki's three counts: New (never answered), Learn (answered, still under a day) and Due (reviews that are due). */
export const kindOf = (c: Card, now = Date.now()): "new" | "learn" | "due" | "later" =>
  c.reps === 0 ? "new" : c.interval < DAY ? (c.due > now + LEARN_AHEAD ? "later" : "learn") : c.due > now ? "later" : "due";
export const counts = (cards: Card[], now = Date.now()) => {
  const n = { new: 0, learn: 0, due: 0, total: cards.length };
  for (const c of cards) { const k = kindOf(c, now); if (k !== "later") n[k]++; }
  return n;
};
export type DeckNode = { name: string; path: string; counts: ReturnType<typeof counts>; children: DeckNode[] };
/** Decks as a tree for the deck table: parents add up their subdecks. */
export function deckTree(cards: Card[], now = Date.now(), empty: string[] = []): DeckNode[] {
  const paths = new Map<string, string>(); // lower-case path -> path as first written
  for (const name of [...cards.map(c => c.subject), ...empty]) {
    const parts = name.split(SEP).map(x => x.trim()).filter(Boolean);
    for (let i = 1; i <= parts.length; i++) { const path = parts.slice(0, i).join(SEP); if (!paths.has(path.toLowerCase())) paths.set(path.toLowerCase(), path); }
  }
  const build = (parent: string): DeckNode[] =>
    [...paths.values()]
      .filter(p => (parent ? p.toLowerCase().startsWith(parent.toLowerCase() + SEP) : true) && p.split(SEP).length === (parent ? parent.split(SEP).length + 1 : 1))
      .sort((a, b) => a.localeCompare(b))
      .map(path => ({ name: path.split(SEP).at(-1)!, path, counts: counts(pick(cards, path), now), children: build(path) }));
  return build("");
}
/** The cards to study now, in Anki's order: learning, then reviews, then new; learning cards not due yet come last. */
export const studyQueue = (cards: Card[], now = Date.now()) => {
  const rank = (c: Card) => (c.due > now && c.reps ? 3 : "learn due new".indexOf(kindOf(c, now)));
  return cards.filter(c => kindOf(c, now) !== "later").sort((a, b) => rank(a) - rank(b) || a.due - b.due);
};
