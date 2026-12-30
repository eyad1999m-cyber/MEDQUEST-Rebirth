// Achievements for every section: three stars each, each star claimed once.
// Progress is either derived from data other features already store, or counted here with bump().
// The hardest achievement of a section carries a title, kept in the record when its third star is claimed.
import { allAnswers } from "../stats.ts";
import { readCards, readDeckNames } from "../practice/cards.ts";
import { readSamples } from "../focus/samples.ts";
import { readPlans } from "../planner/plan.ts";
import { readHistory, hospitalStats } from "../hospital/care.ts";
import { readShelf } from "../library/shelf.ts";
import { readWallet, level } from "../wallet.ts";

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
export const writeRec = save;
export function bump(s: Store | undefined, id: string, by = 1) { if (!s) return; const r = readRec(s); r.counts[id] = (r.counts[id] ?? 0) + by; save(s, r); }
export function bumpMax(s: Store | undefined, id: string, v: number) { if (!s) return; const r = readRec(s); if (v > (r.counts[id] ?? 0)) { r.counts[id] = Math.floor(v); save(s, r); } }

export const sections = ["Game Arena", "Practice", "Flashcards", "Study Plan", "Library", "Professor AI", "Focus Lab", "Hospital", "Social", "Progress"] as const;
export type Section = (typeof sections)[number];
type Ctx = { count: (id: string) => number; answers: { total: number; correct: number }; cards: number; decks: number; samples: { minutes: number }[]; plans: number; tasks: number; saved: number; discharged: number; level: number; taskMinutes: number; shelved: number; cases: number; wardDays: number };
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
  { id: "daily", section: "Practice", name: "Daily habit", about: "Answer the daily question", tiers: [1, 7, 30], title: "Daily Scholar", progress: (c) => c.count("daily.answered") },
  { id: "daily-right", section: "Practice", name: "Daily ace", about: "Answer the daily question right", tiers: [1, 7, 30], progress: (c) => c.count("daily.right") },
  { id: "plans", section: "Study Plan", name: "Planner", about: "Create study plans", tiers: [1, 3, 10], progress: (c) => c.plans },
  { id: "tasks", section: "Study Plan", name: "On track", about: "Finish plan tasks", tiers: [5, 30, 100], title: "Master Planner", progress: (c) => c.tasks },
  { id: "plan-hours", section: "Study Plan", name: "Planned hours", about: "Hours of finished plan tasks", tiers: [1, 20, 100], progress: (c) => Math.floor(c.taskMinutes / 60) },
  { id: "plan-speed", section: "Study Plan", name: "Know your speed", about: "Measure your reading speed and use it in a plan", tiers: [1, 1, 1], progress: (c) => c.count("plan.speed") },
  { id: "plan-days", section: "Study Plan", name: "Exam ready", about: "Create plans with an exam date and topics", tiers: [1, 3, 10], progress: (c) => c.plans },
  { id: "shelved", section: "Library", name: "Organizer", about: "Put books on a shelf", tiers: [1, 10, 30], progress: (c) => c.shelved },
  { id: "books", section: "Library", name: "Bookworm", about: "Add books to the Library", tiers: [1, 10, 30], title: "Bookworm", progress: (c) => c.count("lib.files") },
  { id: "infographics", section: "Library", name: "Designer", about: "Save infographics", tiers: [1, 10, 40], progress: (c) => c.saved },
  { id: "ai-asked", section: "Professor AI", name: "Curious mind", about: "Ask Professor AI", tiers: [1, 50, 300], title: "Professor's Pet", progress: (c) => c.count("ai.asked") },
  { id: "ai-chats", section: "Professor AI", name: "Conversations", about: "Start new chats", tiers: [1, 10, 40], progress: (c) => c.count("ai.chats") },
  { id: "ai-deep", section: "Professor AI", name: "Deep dive", about: "Longest chat (questions)", tiers: [5, 20, 50], progress: (c) => c.count("ai.deep") },
  { id: "samples", section: "Focus Lab", name: "Sample collector", about: "Store study samples", tiers: [1, 100, 500], progress: (c) => c.samples.length },
  { id: "hours", section: "Focus Lab", name: "Focus hours", about: "Hours studied in the laboratory", tiers: [1, 25, 100], progress: (c) => Math.floor(c.samples.reduce((m, s) => m + s.minutes, 0) / 60) },
  { id: "patients", section: "Hospital", name: "Doctor on duty", about: "Discharge patients healthy", tiers: [1, 25, 150], title: "Chief Doctor", progress: (c) => c.discharged },
  { id: "cases", section: "Hospital", name: "Full ward", about: "Patients who left your ward", tiers: [1, 25, 150], progress: (c) => c.cases },
  { id: "ward-days", section: "Hospital", name: "Night shift", about: "Patient-days cared for", tiers: [3, 30, 200], progress: (c) => c.wardDays },
  { id: "teams", section: "Social", name: "Team player", about: "Join teams", tiers: [1, 2, 5], progress: (c) => c.count("teams") },
  { id: "challenges", section: "Social", name: "Challenger", about: "Take part in challenges", tiers: [1, 5, 20], progress: (c) => c.count("challenges") },
  { id: "challenge-wins", section: "Social", name: "Winner", about: "Win challenges against friends", tiers: [1, 5, 20], title: "Champion", progress: (c) => c.count("challenge.wins") },
  { id: "friends", section: "Social", name: "Friendly", about: "Have friends", tiers: [1, 5, 20], title: "Friend of All", progress: (c) => c.count("friends") },
  { id: "level", section: "Progress", name: "Climber", about: "Reach a level", tiers: [5, 25, 50], title: "Veteran", progress: (c) => c.level },
  { id: "missions", section: "Progress", name: "Mission runner", about: "Claim missions", tiers: [5, 50, 200], progress: (c) => c.count("missions.claimed") },
  { id: "sets", section: "Progress", name: "Full set", about: "Claim a full mission set bonus", tiers: [1, 5, 20], title: "Set Master", progress: (c) => c.count("missions.sets") },
  { id: "shop", section: "Progress", name: "Shopper", about: "Buy things in the Shop", tiers: [1, 10, 40], progress: (c) => c.count("shop.bought") },
  { id: "drinks", section: "Progress", name: "Boosted", about: "Drink boost drinks", tiers: [1, 20, 100], title: "Caffeinated", progress: (c) => c.count("drinks.used") },
  { id: "long", section: "Focus Lab", name: "Marathon", about: "Longest single session (minutes)", tiers: [60, 90, 180], title: "Marathon Runner", progress: (c) => c.samples.reduce((m, s) => Math.max(m, s.minutes), 0) },
];
export const rewards = [{ xp: 50, coins: 25, pills: 2 }, { xp: 150, coins: 75, pills: 5 }, { xp: 400, coins: 200, pills: 12, boost: true }] as const;

export type Row = Omit<Def, "progress"> & { progress: number; stars: number; claimed: number };
export function rows(s: Storage, r = readRec(s)): Row[] {
  let samples: { minutes: number }[] = [];
  try { samples = readSamples(s); } catch { /* no samples */ }
  const cards = readCards(s), plans = readPlans(s), w = readWallet(s);
  const c: Ctx = { count: (id) => r.counts[id] ?? 0, answers: allAnswers(s), cards: cards.length, decks: new Set([...cards.map((x) => x.subject), ...readDeckNames(s)]).size, samples, plans: plans.length, tasks: plans.reduce((n, p) => n + p.tasks.filter((t) => t.done).length, 0), saved: r.counts["info.saved"] ?? 0, discharged: readHistory(s).filter((o) => !o.died).length, level: level(w.xp), taskMinutes: plans.reduce((n, p) => n + p.tasks.filter((t) => t.done).reduce((m, t) => m + t.minutes, 0), 0), shelved: Object.keys(readShelf(s)).length, cases: readHistory(s).length, wardDays: hospitalStats(readHistory(s), null, Date.now()).days };
  return catalog.map((d) => { const p = d.progress(c); return { ...d, progress: p, stars: d.tiers.filter((t) => p >= t).length, claimed: r.claimed[d.id] ?? 0 }; });
}
export function addTitle(s: Storage, title: string) { const r = readRec(s); if (!r.titles.includes(title)) { r.titles.push(title); save(s, r); } }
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
