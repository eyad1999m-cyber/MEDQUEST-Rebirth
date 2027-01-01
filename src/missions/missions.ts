// Daily and weekly missions, tracked from real activity on this device (activity log in src/stats.ts).
// Days are local calendar days; weeks start on Saturday (the Egyptian week).
// Each mission is claimed once for its reward, so repeating play cannot farm them.
import type { Day } from "../stats";
import { bump } from "../achievements/engine.ts";
import { soon } from "../others.ts";
import type { DrinkId } from "../wallet";
// Same day key and change event as the activity log in src/stats.ts (not imported, so node tests load this file alone).
export const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const changed = "medquest:missions";
type Store = Pick<Storage, "getItem" | "setItem">;
type Read = Pick<Storage, "getItem">;
const claimKey = "medquest.missions.v1", keepDays = 21;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const weekStart = (d: Date) => addDays(startOfDay(d), -((d.getDay() + 1) % 7)); // Saturday 00:00
export const nextReset = (period: Period, now = new Date()) => (period === "daily" ? addDays(startOfDay(now), 1) : addDays(weekStart(now), 7)).getTime();
function notify() { if (typeof window !== "undefined") window.dispatchEvent(new Event(changed)); }

export type Period = "daily" | "weekly";
type Totals = Day & { minutes: number; sessions: number; studyDays: number };
type Template = { id: string; kind: string; title: string; goal: number; unit: string; measure: (t: Totals) => number };
const t = (id: string, kind: string, title: string, goal: number, unit: string, measure: (t: Totals) => number): Template => ({ id, kind, title, goal, unit, measure });
// One mission per kind in a set, so a day never asks for the same thing twice.
export const pools: Record<Period, Template[]> = {
  daily: [
    t("focus-30", "focus", "Focus for 30 minutes", 30, "min", (x) => x.minutes),
    t("focus-45", "focus", "Focus for 45 minutes", 45, "min", (x) => x.minutes),
    t("sessions-2", "sessions", "Finish 2 Focus Lab sessions", 2, "sessions", (x) => x.sessions),
    t("correct-15", "correct", "Answer 15 questions right", 15, "right", (x) => x.correct),
    t("correct-25", "correct", "Answer 25 questions right", 25, "right", (x) => x.correct),
    t("answers-30", "answers", "Answer 30 questions in any game", 30, "answered", (x) => x.answers),
    t("win-1", "game", "Win a Monster Battle", 1, "wins", (x) => x.wins),
    t("defuse-1", "game", "Defuse a bomb", 1, "bombs", (x) => x.defused),
  ],
  weekly: [
    t("focus-360", "focus", "Focus for 6 hours", 360, "min", (x) => x.minutes),
    t("focus-600", "focus", "Focus for 10 hours", 600, "min", (x) => x.minutes),
    t("sessions-10", "sessions", "Finish 10 Focus Lab sessions", 10, "sessions", (x) => x.sessions),
    t("days-5", "days", "Study on 5 different days", 5, "days", (x) => x.studyDays),
    t("correct-100", "correct", "Answer 100 questions right", 100, "right", (x) => x.correct),
    t("correct-200", "correct", "Answer 200 questions right", 200, "right", (x) => x.correct),
    t("answers-250", "answers", "Answer 250 questions in any game", 250, "answered", (x) => x.answers),
    t("win-5", "battle", "Win 5 Monster Battles", 5, "wins", (x) => x.wins),
    t("defuse-3", "bomb", "Defuse 3 bombs", 3, "bombs", (x) => x.defused),
    t("restore-1", "revenge", "Restore a memory in Revenge Mode", 1, "memories", (x) => x.restored),
  ],
};
export const sizes: Record<Period, number> = { daily: 3, weekly: 5 };
export const rewards: Record<Period, { xp: number; coins: number }> = { daily: { xp: 30, coins: 15 }, weekly: { xp: 150, coins: 75 } };
export const bonus: Record<Period, { xp: number; coins: number }> = { daily: { xp: 0, coins: 20 }, weekly: { xp: 100, coins: 50 } };

// Finishing a whole set also drops one boost drink. Percent chances, each table adds up to 100.
export const drops: Record<Period, [DrinkId, number][]> = {
  daily: [["tea", 80], ["coffee", 12], ["nescafe", 5], ["redbull", 2], ["monster", 1]],
  weekly: [["coffee", 80], ["nescafe", 10], ["redbull", 6], ["monster", 4]],
};
export function rollFrom(table: [DrinkId, number][], r: number): DrinkId {
  let left = r * 100;
  for (const [id, chance] of table) if ((left -= chance) < 0) return id;
  return table[0][0];
}
export const rollDrink = (period: Period, r: number) => rollFrom(drops[period], r);
// Study Plan: finishing every task of a plan day gifts a drink; the more hours that day held, the better the odds.
export const planDrops: { fromHours: number; table: [DrinkId, number][] }[] = [
  { fromHours: 0, table: [["tea", 70], ["coffee", 22], ["nescafe", 6], ["redbull", 1.5], ["monster", 0.5]] },
  { fromHours: 2, table: [["tea", 50], ["coffee", 30], ["nescafe", 14], ["redbull", 4], ["monster", 2]] },
  { fromHours: 4, table: [["tea", 35], ["coffee", 33], ["nescafe", 20], ["redbull", 8], ["monster", 4]] },
  { fromHours: 6, table: [["tea", 25], ["coffee", 30], ["nescafe", 25], ["redbull", 13], ["monster", 7]] },
];
export const planTable = (minutes: number) => planDrops.filter((p) => minutes >= p.fromHours * 60).at(-1)!.table;
// Once per plan day; returns the drink, or null when that day was already rewarded.
export function claimPlanDay(storage: Store, day: string, minutes: number, rand = Math.random) {
  const claimed = readClaimed(storage), id = `plan:${day}`;
  if (claimed.includes(id)) return null;
  try { storage.setItem(claimKey, JSON.stringify([...claimed, id])); } catch { return null; }
  notify(); soon();
  return rollFrom(planTable(minutes), rand());
}

// Same picks all day (or week) for everyone on this device: a small seeded shuffle of the period key.
function seeded(key: string) {
  let h = 2166136261;
  for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)) >>> 0) / 2 ** 32;
}
export function pick(period: Period, key: string) {
  const rand = seeded(period + key), bag = [...pools[period]], out: Template[] = [];
  while (out.length < sizes[period] && bag.length) {
    const m = bag.splice(Math.floor(rand() * bag.length), 1)[0];
    if (!out.some((o) => o.kind === m.kind)) out.push(m);
  }
  return out;
}

export type Mission = { id: string; key: string; period: Period; title: string; goal: number; unit: string; progress: number; done: boolean; claimed: boolean };
export function readClaimed(storage: Read): string[] {
  try { const c = JSON.parse(storage.getItem(claimKey) ?? "[]"); if (Array.isArray(c)) return c.filter((x) => typeof x === "string"); } catch { /* damaged: start again */ }
  return [];
}
const periodKey = (period: Period, now: Date) => dayKey(period === "daily" ? now : weekStart(now));
// samples: finished Focus Lab sessions (minutes, completedAt).
export function missions(period: Period, log: Record<string, Day>, samples: { minutes: number; completedAt: number }[], claimed: string[], now = new Date()): Mission[] {
  const from = period === "daily" ? startOfDay(now) : weekStart(now), to = new Date(nextReset(period, now)), key = periodKey(period, now);
  const inside = samples.filter((s) => s.completedAt >= from.getTime() && s.completedAt < to.getTime());
  const totals: Totals = { answers: 0, correct: 0, wins: 0, defused: 0, restored: 0, minutes: 0, sessions: inside.length, studyDays: new Set(inside.map((s) => dayKey(new Date(s.completedAt)))).size };
  for (const s of inside) totals.minutes += s.minutes;
  for (let d = from; d < to; d = addDays(d, 1)) {
    const day = log[dayKey(d)];
    if (day) for (const k of ["answers", "correct", "wins", "defused", "restored"] as const) totals[k] += day[k];
  }
  return pick(period, key).map((m) => {
    const progress = Math.min(m.goal, Math.floor(m.measure(totals))), id = `${period}:${key}:${m.id}`;
    return { id, key: m.id, period, title: m.title, goal: m.goal, unit: m.unit, progress, done: progress >= m.goal, claimed: claimed.includes(id) };
  });
}
export const bonusId = (period: Period, now = new Date()) => `${period}:${periodKey(period, now)}:bonus`;
// Claims one finished mission (or the set bonus once every mission of the set is claimed). Returns the reward, or null.
export function claim(storage: Store, list: Mission[], id: string, now = new Date(), rand = Math.random) {
  const claimed = readClaimed(storage), period = list[0]?.period;
  if (!period || claimed.includes(id)) return null;
  const m = list.find((x) => x.id === id);
  const reward = m ? (m.done ? rewards[period] : null) : id === bonusId(period, now) && list.every((x) => claimed.includes(x.id)) ? { ...bonus[period], drink: rollDrink(period, rand()) } : null;
  if (!reward) return null;
  const keepFrom = dayKey(addDays(now, -keepDays));
  try { storage.setItem(claimKey, JSON.stringify([...claimed.filter((c) => c.split(":")[1] >= keepFrom), id])); } catch { return null; }
  notify(); soon();
  bump(storage, "missions.claimed");
  if (!m) bump(storage, "missions.sets");
  return reward;
}
