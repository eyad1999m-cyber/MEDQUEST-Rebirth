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
export function recordAnswer(storage: Pick<Storage, "getItem" | "setItem"> | undefined, correct: boolean) {
  if (!storage) return;
  const a = readAnswers(storage);
  try { storage.setItem(answerKey, JSON.stringify({ total: a.total + 1, correct: a.correct + (correct ? 1 : 0) })); } catch { /* storage blocked */ }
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
  const prevWeek = Array.from({ length: 7 }, (_, i) => minutesOn(addDays(today, i - 13))).reduce((m, x) => m + x, 0);
  const month = Array.from({ length: 30 }, (_, i) => { const d = addDays(today, i - 29); return { date: d, minutes: minutesOn(d) }; });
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
  return { week, prevWeek, month, year, heatmap, current, longest, bestDay: top(byWeekday), bestHour: top(byHour) };
}

// Motivation for the Statistics page, picked from the student's own numbers.
const tips = [
  "Small sessions, every day, make great doctors.",
  "Consistency beats intensity. Show up again today.",
  "Every sample in your cabinet is a step toward the white coat.",
  "Hard topics get easier the third time. Keep going back.",
  "Your future patients are counting on today's study.",
  "One focused hour beats three distracted ones.",
  "Progress, not perfection.",
];
export function motivation(a: Pick<ReturnType<typeof studyAnalytics>, "week" | "prevWeek" | "current" | "longest">, accuracy: number | null, now = new Date()) {
  const today = a.week[6].minutes, thisWeek = a.week.reduce((m, d) => m + d.minutes, 0), n = a.current;
  const title =
    !a.longest ? "Your journey starts with one sample"
    : n >= 3 && n === a.longest && today ? `New record: ${n} days in a row!`
    : n >= 3 && today ? `${n} days in a row. Keep the chain alive!`
    : n && !today ? `Your ${n}-day streak needs you today`
    : today ? "Great work today, doctor"
    : "Every comeback starts with one session";
  const line =
    !a.longest ? "Finish your first Focus Lab sample and your statistics come alive."
    : thisWeek > a.prevWeek && a.prevWeek ? `You studied ${Math.round((thisWeek / a.prevWeek - 1) * 100)}% more than last week.`
    : thisWeek > a.prevWeek ? `${hours(thisWeek)} this week. You are ahead of last week.`
    : a.prevWeek > thisWeek ? `${hours(a.prevWeek - thisWeek)} to match last week. You can do it.`
    : accuracy !== null && accuracy >= 0.8 ? `${Math.round(accuracy * 100)}% accuracy. Your answers are sharp.`
    : tips[Math.floor(now.getTime() / 86_400_000) % tips.length];
  return { title, line };
}
