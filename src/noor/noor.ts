// NOOR reminders: the student's settings, and which reminder comes next. Pure apart from the storage passed in, so it runs in node tests.
// Nothing here pays XP or coins, and skipping is never recorded.
import { items, type Item, type Moment } from "./content.ts";

type Store = Pick<Storage, "getItem" | "setItem">;
export type Often = "always" | "second" | "day";
export type NoorSettings = { on: boolean; open: boolean; before: boolean; break: boolean; often: Often };
/** seen: ids shown lately, newest last. asked: how many times a moment came up. day: the last day a moment showed one. */
type Saved = NoorSettings & { seen: string[]; asked: Partial<Record<Moment, number>>; day: Partial<Record<Moment, string>> };
export const NOOR_KEY = "medquest.noor.v1"; // kept by a progress reset (cloud/progressReset.ts), so "off" stays off
const fresh: Saved = { on: true, open: true, before: true, break: true, often: "second", seen: [], asked: {}, day: {} };

export function readNoor(store: Store): Saved {
  try { return { ...fresh, ...JSON.parse(store.getItem(NOOR_KEY) || "{}") }; } catch { return fresh; }
}
export function saveNoor(store: Store, change: Partial<Saved>) {
  const next = { ...readNoor(store), ...change };
  try { store.setItem(NOOR_KEY, JSON.stringify(next)); } catch { /* storage full or blocked */ }
  return next;
}
/** The reminder to show now, or null when it is off or not its turn. Never seen comes first, then the one seen longest ago. */
export function take(store: Store, moment: Moment, day: string): Item | null {
  const s = readNoor(store);
  if (!s.on || !s[moment]) return null;
  const asked = s.asked[moment] ?? 0;
  // Opening the app is once a day whatever the student chose.
  const due = moment === "open" || s.often === "day" ? s.day[moment] !== day : s.often === "always" || asked % 2 === 0;
  const change: Partial<Saved> = { asked: { ...s.asked, [moment]: asked + 1 } };
  if (!due) { saveNoor(store, change); return null; }
  const item = items.filter((i) => i.moments.includes(moment)).sort((a, b) => s.seen.indexOf(a.id) - s.seen.indexOf(b.id))[0];
  saveNoor(store, { ...change, day: { ...s.day, [moment]: day }, seen: [...s.seen.filter((id) => id !== item.id), item.id] });
  return item;
}
