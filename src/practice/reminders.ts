// When to tell the student that flashcards are due: the bell rings, a chime plays and the bell lists what is due.
import { isDue, type Card } from "./cards.ts";
export type Reminder = { on: boolean; time: string; sound: boolean }; // time "HH:MM", or "" = as soon as cards are due
export const defaults: Reminder = { on: true, time: "", sound: true };
export type Memory = { day: string; count: number; at: number }; // the last notice: local day, cards due then, when
const MEM = "medquest.flashcards.notified.v1";
export const reminderKey = "medquest.flashcards.reminder.v1", REMINDER_EVENT = "medquest:reminder";
/** The bell's "Review" button sends the student to Practice › Flashcards through this. */
export const OPEN_CARDS = "medquest:open-cards", OPEN_CARDS_KEY = "medquest.practice.mode";
/** The Study Plan asks Flashcards to open one deck/lecture ({subject, lecture, tab}). */
export const OPEN_DECK_KEY = "medquest.flashcards.open";
const MIN_GAP = 10 * 60_000;

export const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
export function readReminder(storage: Pick<Storage, "getItem"> = localStorage): Reminder {
  try {
    const r = JSON.parse(storage.getItem(reminderKey) ?? "{}");
    return { on: r.on !== false, sound: r.sound !== false, time: /^([01]\d|2[0-3]):[0-5]\d$/.test(r.time) ? r.time : "" };
  } catch { return defaults; }
}
export function writeReminder(r: Reminder, storage: Pick<Storage, "setItem"> = localStorage) {
  try { storage.setItem(reminderKey, JSON.stringify(r)); } catch { /* storage full: keep the old setting */ }
  window.dispatchEvent(new Event(REMINDER_EVENT));
}
export function readMemory(storage: Pick<Storage, "getItem"> = localStorage): Memory | null {
  try {
    const m = JSON.parse(storage.getItem(MEM) ?? "null");
    return m && typeof m.day === "string" && Number.isFinite(m.count) && Number.isFinite(m.at) ? m : null;
  } catch { return null; }
}
export function writeMemory(m: Memory, storage: Pick<Storage, "setItem"> = localStorage) { try { storage.setItem(MEM, JSON.stringify(m)); } catch { /* ring again next time */ } }

/** Due cards per deck (its full path), for the bell: one notification each. */
export function dueSummary(cards: Card[], now = Date.now()) {
  const groups = new Map<string, { deck: string; count: number }>();
  for (const c of cards) if (isDue(c, now)) {
    const k = c.subject.toLowerCase(), g = groups.get(k) ?? { deck: c.subject, count: 0 };
    g.count++; groups.set(k, g);
  }
  const list = [...groups.values()].sort((a, b) => b.count - a.count);
  return { total: list.reduce((n, g) => n + g.count, 0), groups: list };
}

/** Sends the student to Practice › Flashcards, on one deck when its path is given. */
export function openCards(deck?: string) {
  if (deck) sessionStorage.setItem(OPEN_DECK_KEY, JSON.stringify({ subject: deck, lecture: "", tab: "study" }));
  sessionStorage.setItem(OPEN_CARDS_KEY, "cards");
  window.dispatchEvent(new Event(OPEN_CARDS));
}

/**
 * With a daily time set: once a day, from that time on, when cards are due.
 * Without: when the app finds cards due, and again when more fall due, at most every 10 minutes.
 */
export function shouldNotify(r: Reminder, due: number, now: Date, last: Memory | null) {
  if (!r.on || due <= 0) return false;
  if (r.time) {
    const [h, m] = r.time.split(":").map(Number);
    return now.getHours() * 60 + now.getMinutes() >= h * 60 + m && last?.day !== dayKey(now);
  }
  return !last || last.day !== dayKey(now) || (due > last.count && now.getTime() - last.at >= MIN_GAP);
}
