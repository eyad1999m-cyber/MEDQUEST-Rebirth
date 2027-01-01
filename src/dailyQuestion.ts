// Dashboard Daily Question: one question a day, picked from the student's own Practice bank and Library question books.
import { readBank as readPractice } from "./practice/bank.ts";
import { bump } from "./achievements/engine.ts";
import { readBank as readBooks } from "./qbook/bank.ts";
import { rollDrink } from "./missions/missions.ts";
import type { DrinkId } from "./wallet.ts";
import { soon } from "./others.ts";

export type Daily = { id: string; source: string; stem: string; choices: string[]; correct: number; explanation: string; highlights: string[] };
type Store = Pick<Storage, "getItem" | "setItem">;
const KEY = "medquest.daily.v1";
// Owner: 10 coins + 4 XP for a right answer.
export const dailyReward = { coins: 10, xp: 4 };
// A free drink for every 10 days with a right answer (not necessarily in a row: my reading of "ten days right").
export const GIFT_DAYS = 10;
const daysKey = "medquest.daily.days.v1";
export function giftDays(s: Pick<Storage, "getItem">) {
  try { const d = JSON.parse(s.getItem(daysKey) ?? "null"); return Number.isInteger(d?.days) && d.days >= 0 && d.days < GIFT_DAYS ? d.days as number : 0; } catch { return 0; }
}
/** Counts today as a right-answer day once; returns a gift drink when this day completes ten. */
export function countRightDay(s: Store, now = new Date(), rand = Math.random): DrinkId | null {
  const day = dayKey(now);
  let last = "";
  try { last = JSON.parse(s.getItem(daysKey) ?? "null")?.last ?? ""; } catch { /* damaged: start again */ }
  if (last === day) return null;
  const days = giftDays(s) + 1, gift = days >= GIFT_DAYS;
  try { s.setItem(daysKey, JSON.stringify({ days: gift ? 0 : days, last: day })); } catch { return null; }
  return gift ? rollDrink("weekly", rand()) : null;
}

export function pool(storage: Pick<Storage, "getItem">): Daily[] {
  const practice = readPractice(storage).map((q) => ({ id: `practice:${q.id}`, source: `${q.subject} · ${q.topic}`, stem: q.stem, choices: q.choices, correct: q.correct, explanation: q.explanation, highlights: q.highlights }));
  const books = Object.entries(readBooks(storage)).flatMap(([file, b]) =>
    (b?.chapters ?? []).flatMap((c, ci) => (c?.questions ?? []).flatMap((q) =>
      q && Number.isInteger(q.answer) && q.choices?.length >= 2 && q.answer! < q.choices.length && q.stem
        ? [{ id: `qbook:${file}:${ci}:${q.no}`, source: `${b.subject} · ${c.title}`, stem: q.stem, choices: q.choices, correct: q.answer!, explanation: q.explanation ?? "", highlights: [] }]
        : [])));
  return [...practice, ...books];
}
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
// FNV-1a: the same day always lands on the same question while the bank is unchanged.
function hash(s: string) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }

type Saved = { day: string; id: string; choice?: number };
function readSaved(storage: Pick<Storage, "getItem">): Saved | null {
  try { const s = JSON.parse(storage.getItem(KEY) ?? "null"); return typeof s?.day === "string" && typeof s?.id === "string" ? s : null; } catch { return null; }
}
/** Today's question (kept once seen, so new books don't swap it) and the answer given, if any. */
export function today(storage: Store, now = new Date()): { q: Daily; choice?: number } | null {
  const all = pool(storage), day = dayKey(now), s = readSaved(storage);
  if (!all.length) return null;
  const kept = s?.day === day ? all.find((q) => q.id === s.id) : undefined;
  if (kept) return { q: kept, choice: Number.isInteger(s!.choice) ? s!.choice : undefined };
  if (s?.day === day && s.choice !== undefined) return null; // answered on another device, from a book that is not on this one
  const q = all[hash(day) % all.length];
  try { storage.setItem(KEY, JSON.stringify({ day, id: q.id })); } catch { /* storage blocked */ }
  return { q };
}
export const answeredToday = (storage: Store, now = new Date()) => { const s = readSaved(storage); return s?.day === dayKey(now) && s.choice !== undefined; };
export function answer(storage: Store, q: Daily, choice: number, now = new Date()) {
  try { storage.setItem(KEY, JSON.stringify({ day: dayKey(now), id: q.id, choice })); } catch { return; }
  bump(storage, "daily.answered");
  if (choice === q.correct) bump(storage, "daily.right");
  soon();
}
