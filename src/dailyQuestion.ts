// Dashboard Daily Question: one question a day, picked from the student's own Practice bank and Library question books.
import { readBank as readPractice } from "./practice/bank.ts";
import { readBank as readBooks } from "./qbook/bank.ts";

export type Daily = { id: string; source: string; stem: string; choices: string[]; correct: number; explanation: string };
type Store = Pick<Storage, "getItem" | "setItem">;
const KEY = "medquest.daily.v1";
// Owner: coins + 2 XP for a right answer; the coin amount is my first guess.
export const dailyReward = { coins: 20, xp: 2 };

export function pool(storage: Pick<Storage, "getItem">): Daily[] {
  const practice = readPractice(storage).map((q) => ({ id: `practice:${q.id}`, source: `${q.subject} · ${q.topic}`, stem: q.stem, choices: q.choices, correct: q.correct, explanation: q.explanation }));
  const books = Object.entries(readBooks(storage)).flatMap(([file, b]) =>
    (b?.chapters ?? []).flatMap((c, ci) => (c?.questions ?? []).flatMap((q) =>
      q && Number.isInteger(q.answer) && q.choices?.length >= 2 && q.answer! < q.choices.length && q.stem
        ? [{ id: `qbook:${file}:${ci}:${q.no}`, source: `${b.subject} · ${c.title}`, stem: q.stem, choices: q.choices, correct: q.answer!, explanation: q.explanation ?? "" }]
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
  const q = all[hash(day) % all.length];
  try { storage.setItem(KEY, JSON.stringify({ day, id: q.id })); } catch { /* storage blocked */ }
  return { q };
}
export function answer(storage: Store, q: Daily, choice: number, now = new Date()) {
  try { storage.setItem(KEY, JSON.stringify({ day: dayKey(now), id: q.id, choice })); } catch { /* storage blocked */ }
}
