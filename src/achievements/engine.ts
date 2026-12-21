// Achievements for every section: three stars each, each star claimed once.
// Progress is either derived from data other features already store, or counted here with bump().
// The hardest achievement of a section carries a title, kept in the record when its third star is claimed.
import { readAnswers } from "../stats.ts";
import { readCards, readDeckNames } from "../practice/cards.ts";
import { readSamples } from "../focus/samples.ts";

const key = "medquest.ach.v1";
type Store = Pick<Storage, "getItem" | "setItem">;
export type Rec = { counts: Record<string, number>; claimed: Record<string, number>; titles: string[] };
const num = (n: unknown) => (Number.isInteger(n) && (n as number) > 0 ? (n as number) : 0);
const nums = (o: unknown) => Object.fromEntries(Object.entries(o && typeof o === "object" ? o : {}).map(([k, v]) => [k, num(v)]).filter(([, v]) => v));
export function readRec(storage: Pick<Storage, "getItem">): Rec {
  let r: Partial<Rec> = {};
  try { r = JSON.parse(storage.getItem(key) ?? "null") ?? {}; } catch { /* damaged record: start again */ }
  return { counts: nums(r.counts), claimed: nums(r.claimed), titles: Array.isArray(r.titles) ? r.titles.filter((t) => typeof t === "string") : [] };
}
const save = (s: Store, r: Rec) => {
  try { s.setItem(key, JSON.stringify(r)); } catch { /* storage blocked */ }
  if (typeof window !== "undefined") window.dispatchEvent(new Event("medquest:ach"));
};
export function bump(s: Store | undefined, id: string, by = 1) { if (!s) return; const r = readRec(s); r.counts[id] = (r.counts[id] ?? 0) + by; save(s, r); }
export function bumpMax(s: Store | undefined, id: string, v: number) { if (!s) return; const r = readRec(s); if (v > (r.counts[id] ?? 0)) { r.counts[id] = Math.floor(v); save(s, r); } }

export type Section = "Game Arena" | "Practice" | "Flashcards" | "Focus Lab";
export const sections: Section[] = ["Game Arena", "Practice", "Flashcards", "Focus Lab"];
type Ctx = { count: (id: string) => number; answers: { total: number; correct: number }; cards: number; decks: number; samples: { minutes: number }[] };
export type Def = { id: string; section: Section; name: string; about: string; tiers: readonly [number, number, number]; title?: string; progress: (c: Ctx) => number };
export const catalog: Def[] = [
  { id: "rush-right", section: "Game Arena", name: "Desk Rush scholar", about: "Answer right in Desk Rush", tiers: [50, 300, 1500], progress: (c) => c.count("rush.right") },
  { id: "bomb-defuse", section: "Game Arena", name: "Defuser", about: "Defuse bombs", tiers: [1, 10, 50], progress: (c) => c.count("bomb.defused") },
  { id: "bomb-clean", section: "Game Arena", name: "Steady hands", about: "Defuse a bomb without a wrong answer", tiers: [1, 5, 20], title: "Bomb Squad", progress: (c) => c.count("bomb.clean") },
  { id: "answered", section: "Practice", name: "Question grinder", about: "Answer questions in any game", tiers: [50, 500, 5000], progress: (c) => c.answers.total },
  { id: "right", section: "Practice", name: "Sharp mind", about: "Answer questions right", tiers: [25, 250, 2500], title: "Sharp Mind", progress: (c) => c.answers.correct },
  { id: "cards", section: "Flashcards", name: "Card maker", about: "Create flashcards", tiers: [20, 200, 1000], progress: (c) => c.cards },
  { id: "decks", section: "Flashcards", name: "Deck builder", about: "Create decks", tiers: [1, 3, 10], progress: (c) => c.decks },
  { id: "reviews", section: "Flashcards", name: "Reviewer", about: "Review flashcards", tiers: [50, 500, 3000], title: "Card Shark", progress: (c) => c.count("flash.reviews") },
  { id: "samples", section: "Focus Lab", name: "Sample collector", about: "Store study samples", tiers: [1, 100, 500], progress: (c) => c.samples.length },
  { id: "hours", section: "Focus Lab", name: "Focus hours", about: "Hours studied in the laboratory", tiers: [1, 25, 100], progress: (c) => Math.floor(c.samples.reduce((m, s) => m + s.minutes, 0) / 60) },
  { id: "long", section: "Focus Lab", name: "Marathon", about: "Longest single session (minutes)", tiers: [60, 90, 180], title: "Marathon Runner", progress: (c) => c.samples.reduce((m, s) => Math.max(m, s.minutes), 0) },
];
export const rewards = [{ xp: 50, coins: 25, pills: 2 }, { xp: 150, coins: 75, pills: 5 }, { xp: 400, coins: 200, pills: 12, boost: true }] as const;

export type Row = Omit<Def, "progress"> & { progress: number; stars: number; claimed: number };
export function rows(s: Storage, r = readRec(s)): Row[] {
  let samples: { minutes: number }[] = [];
  try { samples = readSamples(s); } catch { /* no samples */ }
  const cards = readCards(s);
  const c: Ctx = { count: (id) => r.counts[id] ?? 0, answers: readAnswers(s), cards: cards.length, decks: new Set([...cards.map((x) => x.subject), ...readDeckNames(s)]).size, samples };
  return catalog.map((d) => { const p = d.progress(c); return { ...d, progress: p, stars: d.tiers.filter((t) => p >= t).length, claimed: r.claimed[d.id] ?? 0 }; });
}
// Claims the next waiting star: returns its reward (and the title when it is the third star), or null.
export function claimStar(s: Storage, id: string) {
  const r = readRec(s), a = rows(s, r).find((x) => x.id === id);
  if (!a || a.claimed >= a.stars) return null;
  r.claimed[id] = a.claimed + 1;
  const title = a.claimed === 2 ? a.title : undefined;
  if (title && !r.titles.includes(title)) r.titles.push(title);
  save(s, r);
  return { reward: rewards[a.claimed], title };
}
