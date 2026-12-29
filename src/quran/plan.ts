// The daily Quran of the owner and one more student (hasQuran): keep the last surah fresh, start a new one, and go back over every older one each week.
// Pure apart from the storage passed in, so it runs in node tests. Nothing here pays XP or coins.
import { addDays, daysBetween } from "../planner/plan.ts";

export const names: Record<number, string> = {
  78: "النبأ", 79: "النازعات", 80: "عبس", 81: "التكوير", 82: "الانفطار", 83: "المطففين", 84: "الانشقاق", 85: "البروج", 86: "الطارق", 87: "الأعلى",
  88: "الغاشية", 89: "الفجر", 90: "البلد", 91: "الشمس", 92: "الليل", 93: "الضحى", 94: "الشرح", 95: "التين", 96: "العلق", 97: "القدر", 98: "البينة",
  99: "الزلزلة", 100: "العاديات", 101: "القارعة", 102: "التكاثر", 103: "العصر", 104: "الهمزة", 105: "الفيل", 106: "قريش", 107: "الماعون", 108: "الكوثر",
  109: "الكافرون", 110: "النصر", 111: "المسد", 112: "الإخلاص", 113: "الفلق", 114: "الناس",
};
/** Al-Ikhlas: the owner knew it from the start (and Al-Fatihah, which is not in this part). */
export const KNOWN = 112;
/** Al-Asr down to An-Nas, then from At-Takathur back up to An-Naba. */
export const order = [...Array.from({ length: 12 }, (_, i) => 103 + i), ...Array.from({ length: 25 }, (_, i) => 102 - i)].filter((n) => n !== KNOWN);

/** Days are local "YYYY-MM-DD". */
export type Quran = { done: Record<number, { learned: string; reviewed: string }>; speed: number; /** how often each ayah is heard; the first version saved 3 under another name */ times: number };
export const QURAN_KEY = "medquest.quran.v1", QURAN_EVENT = "medquest:quran";
export const speeds = [1, 1.25, 1.5], repeats = [1, 3, 5];
/** The owner, and the one student the owner chose (by student number). The page holds nothing private, so this is not a server check. */
export const hasQuran = (card?: { is_admin: boolean; student_no: number }) => !!card && (card.is_admin || card.student_no === 4);
type Store = Pick<Storage, "getItem" | "setItem">;

const isDay = (d: unknown) => typeof d === "string" && /^\d{4}-\d\d-\d\d$/.test(d);
export function readQuran(store: Pick<Store, "getItem">): Quran {
  let s: Partial<Quran> | null = null;
  try { s = JSON.parse(store.getItem(QURAN_KEY) ?? "null"); } catch { /* damaged entry: start again */ }
  const done = Object.fromEntries(Object.entries(s?.done ?? {}).filter(([n, d]) => order.includes(Number(n)) && isDay(d?.learned) && isDay(d?.reviewed)));
  return { done, speed: speeds.includes(s?.speed as number) ? s!.speed! : 1, times: repeats.includes(s?.times as number) ? s!.times! : 1 };
}
/** False when the device has no room for it. */
export function saveQuran(store: Store, q: Quran) {
  try { store.setItem(QURAN_KEY, JSON.stringify(q)); return true; } catch { return false; }
}
export const learn = (q: Quran, n: number, day: string): Quran => ({ ...q, done: { ...q.done, [n]: { learned: q.done[n]?.learned ?? day, reviewed: day } } });
export function forget(q: Quran, n: number): Quran {
  const { [n]: _, ...done } = q.done;
  return { ...q, done };
}

/** The surah learned last; of two on the same day, the later one in the order. */
const newest = (q: Quran, list: number[]) => [...list].sort((a, b) => q.done[a].learned.localeCompare(q.done[b].learned)).at(-1);
/** What today asks for. review: still to go over; next: the surah to learn; rest: one was already learned today, so `next` is tomorrow's. */
export function todaysQuran(q: Quran, day: string): { review: number[]; next?: number; rest: boolean } {
  const known = order.filter((n) => q.done[n]), old = known.filter((n) => q.done[n].learned !== day);
  const last = newest(q, old);
  const review = old.filter((n) => q.done[n].reviewed !== day && (n === last || daysBetween(q.done[n].reviewed, day) >= 7));
  return { review, next: order.find((n) => !q.done[n]), rest: old.length < known.length };
}
/** The last surah comes back the next day, the older ones after a week. */
export const nextReview = (q: Quran, n: number) => addDays(q.done[n].reviewed, n === newest(q, order.filter((x) => q.done[x])) ? 1 : 7);

const OPENED = "medquest.quran.opened"; // this device only
/** Whether to open the Quran page by itself now: on the first opening of the day, unless today's part is already done. Says yes once a day. */
export function openToday(store: Store, day: string) {
  if (store.getItem(OPENED) === day) return false;
  try { store.setItem(OPENED, day); } catch { return false; /* can't remember it: better never than on every opening */ }
  const { review, next, rest } = todaysQuran(readQuran(store), day);
  return review.length > 0 || (!!next && !rest);
}
