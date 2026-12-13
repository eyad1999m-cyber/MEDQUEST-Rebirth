import type { Sample } from "./focus/samples";

// Every answered question (Desk Rush gates for now), counted from the day this shipped.
const answerKey = "medquest.answers.v1";
type Answers = { total: number; correct: number };
export function readAnswers(storage: Pick<Storage, "getItem">): Answers {
  try {
    const a = JSON.parse(storage.getItem(answerKey) ?? "null");
    if (Number.isInteger(a?.total) && Number.isInteger(a?.correct) && a.correct <= a.total) return a;
  } catch { /* damaged record: start again */ }
  return { total: 0, correct: 0 };
}
// id ("lecture:passage") feeds Revenge Mode: a miss joins the list, a later right answer anywhere takes it off.
export function recordAnswer(storage: Pick<Storage, "getItem" | "setItem"> | undefined, correct: boolean, id?: string) {
  if (!storage) return;
  const a = readAnswers(storage);
  try { storage.setItem(answerKey, JSON.stringify({ total: a.total + 1, correct: a.correct + (correct ? 1 : 0) })); } catch { /* storage blocked */ }
  if (!id) return;
  const misses = readMisses(storage).filter((m) => m !== id);
  try { storage.setItem(missKey, JSON.stringify(correct ? misses : [...misses, id])); } catch { /* storage blocked */ }
}
const missKey = "medquest.revenge.v1";
export function readMisses(storage: Pick<Storage, "getItem">): string[] {
  try {
    const m = JSON.parse(storage.getItem(missKey) ?? "[]");
    if (Array.isArray(m)) return m.filter((x) => typeof x === "string");
  } catch { /* damaged list: start again */ }
  return [];
}

const day = (t: number) => new Date(t).toDateString();
export function studyStats(samples: Pick<Sample, "minutes" | "completedAt">[], answers: Answers) {
  const minutes = samples.reduce((m, s) => m + s.minutes, 0),
    days = new Set(samples.map((s) => day(s.completedAt))).size;
  return {
    minutes,
    days,
    longest: samples.reduce((m, s) => Math.max(m, s.minutes), 0),
    dailyAverage: days ? minutes / days : 0,
    questions: answers.total,
    correct: answers.correct,
    accuracy: answers.total ? answers.correct / answers.total : null,
  };
}
export const hours = (m: number) => (m < 60 ? `${Math.round(m)} min` : `${Math.floor(m / 60)} h ${Math.round(m % 60)} min`);

// Visual analytics. Days are local calendar days; a session counts at its start time.
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export function studyAnalytics(samples: Pick<Sample, "minutes" | "completedAt">[], now = new Date()) {
  const byDay = new Map<string, number>(), byWeekday = Array(7).fill(0), byHour = Array(24).fill(0);
  for (const s of samples) {
    const start = new Date(s.completedAt - s.minutes * 60_000), k = dayKey(start);
    byDay.set(k, (byDay.get(k) ?? 0) + s.minutes);
    byWeekday[start.getDay()] += s.minutes;
    byHour[start.getHours()] += s.minutes;
  }
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()),
    minutesOn = (d: Date) => byDay.get(dayKey(d)) ?? 0;
  const week = Array.from({ length: 7 }, (_, i) => { const d = addDays(today, i - 6); return { date: d, minutes: minutesOn(d) }; });
  const year = Array.from({ length: 12 }, (_, i) => {
    const m = new Date(today.getFullYear(), today.getMonth() - 11 + i, 1);
    let minutes = 0;
    for (let d = m; d.getMonth() === m.getMonth(); d = addDays(d, 1)) minutes += minutesOn(d);
    return { month: m, minutes };
  });
  // Heatmap: whole weeks (Sunday first) up to today, 53 columns like GitHub.
  const first = addDays(today, -today.getDay() - 52 * 7);
  const heatmap = Array.from({ length: 53 * 7 }, (_, i) => { const d = addDays(first, i); return { date: d, minutes: d > today ? null : minutesOn(d) }; });
  // Streaks: consecutive study days. Today not studied yet keeps yesterday's streak alive.
  let current = 0;
  for (let d = minutesOn(today) ? today : addDays(today, -1); minutesOn(d); d = addDays(d, -1)) current++;
  const days = [...byDay.keys()].map((k) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d).getTime(); }).sort((a, b) => a - b);
  let longest = 0, run = 0;
  days.forEach((t, i) => { run = i && addDays(new Date(days[i - 1]), 1).getTime() === t ? run + 1 : 1; longest = Math.max(longest, run); });
  const top = (a: number[]) => (a.some(Boolean) ? a.indexOf(Math.max(...a)) : null);
  return { week, year, heatmap, current, longest, bestDay: top(byWeekday), bestHour: top(byHour) };
}
