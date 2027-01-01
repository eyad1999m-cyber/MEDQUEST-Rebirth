// Today's running totals from what this browser already counts, for public.player_daily (migration 0006).
// Reads the other features' storage keys directly so it needs none of their code (and runs under node --test).
import { level } from "../levels.ts";
import { others } from "../others.ts";
const json = (storage: Pick<Storage, "getItem">, key: string) => {
  try { return JSON.parse(storage.getItem(key) ?? "null"); } catch { return null; }
};
const count = (n: unknown) => (Number.isInteger(n) && (n as number) > 0 ? (n as number) : 0);

export function snapshot(storage: Storage, now = new Date()) {
  const samples: { minutes: number; completedAt: number }[] = [];
  for (let i = 0; i < storage.length; i++) {
    const s = storage.key(i)?.startsWith("medquest.focus.sample.v1.") && json(storage, storage.key(i)!);
    if (Number.isFinite(s?.minutes) && Number.isFinite(s?.completedAt)) samples.push(s);
  }
  const answers = json(storage, "medquest.answers.v1"),
    // XP from confirmed My Studies topics is kept apart (src/wallet.ts adds it the same way), so friends see the level the student sees.
    extra = others(storage),
    xp = count(json(storage, "medquest.rewards.v1")?.xp) + count(json(storage, "medquest.studytotals.v1")?.xp) + extra.xp,
    defeats = json(storage, "medquest.bestiary.v1");
  return {
    day: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`,
    xp,
    level: level(xp),
    study_minutes: Math.round(samples.reduce((m, s) => m + s.minutes, 0)),
    questions: count(answers?.total) + extra.total,
    correct: Math.min(count(answers?.correct), count(answers?.total)) + extra.correct,
    bosses: defeats && typeof defeats === "object" && !Array.isArray(defeats) ? Object.values(defeats).reduce<number>((n, v) => n + count(v), 0) : 0,
    streak: streak(samples.map((x) => x.completedAt), now),
  };
}

// Consecutive local days with study, ending today or yesterday (as on the Statistics page).
function streak(times: number[], now: Date) {
  const days = new Set(times.map((t) => new Date(t).toDateString())),
    d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (!days.has(d.toDateString())) d.setDate(d.getDate() - 1);
  let n = 0;
  for (; days.has(d.toDateString()); d.setDate(d.getDate() - 1)) n++;
  return n;
}
