// Small marks that must hold on every device: bell lines closed, missions and daily gifts taken, the daily question answered.
// Two copies are joined, never overwritten, and always the same way round, so devices settle on one value. No imports, so it runs in node tests.
type Mark = { event: string; worth: (v: any) => boolean; join: (a: any, b: any, now: Date) => unknown };
const pad = (n: number) => String(n).padStart(2, "0"), dayOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const words = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x) => typeof x === "string") : []);
const both = (a: unknown, b: unknown) => [...new Set([...words(a), ...words(b)])].sort();
/** Days are saved as 2026-12-9, so they are compared as numbers. */
const num = (day: unknown) => { const [y, m, d] = String(day ?? "").split("-").map(Number); return y * 10000 + m * 100 + d || 0; };
/** The later day wins; on the same day the finished one, then any fixed order. */
const later = (day: string, done: (v: any) => boolean) => (a: any, b: any) =>
  num(a?.[day]) !== num(b?.[day]) ? (num(a?.[day]) > num(b?.[day]) ? a : b) : done(a) !== done(b) ? (done(a) ? a : b) : JSON.stringify(a) > JSON.stringify(b) ? a : b;
const taken = (g: any) => g?.claimed === true, answered = (d: any) => Number.isInteger(d?.choice), some = (v: unknown) => words(v).length > 0;

export const MARKS: Record<string, Mark> = {
  "medquest.missions.v1": { event: "medquest:missions", worth: some, join: (a, b, now) => {
    const from = dayOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 21)); // as long as missions.ts keeps them
    return both(a, b).filter((id) => id.split(":")[1] >= from);
  } },
  "medquest.notices.hidden.v1": { event: "medquest:hidden", worth: some, join: (a, b, now) => both(a, b).filter((k) => !k.startsWith("day:") || k.startsWith(`day:${dayOf(now)}:`)) },
  // Only a gift already taken and a question already answered are sent, so the running clock costs no requests.
  "medquest.gift.v1": { event: "medquest:gift", worth: taken, join: later("day", taken) },
  "medquest.daily.v1": { event: "medquest:daily", worth: answered, join: later("day", answered) },
  "medquest.daily.days.v1": { event: "medquest:daily", worth: (d) => !!d?.last, join: (a, b) => {
    const [x, y] = num(a?.last) >= num(b?.last) ? [a, b] : [b, a]; // 0 on the last day: the drink was given, start counting again
    return { days: x?.days === 0 || (num(x?.last) === num(y?.last) && y?.days === 0) ? 0 : Math.max(Number(a?.days) || 0, Number(b?.days) || 0), last: x?.last };
  } },
};
const parse = (s: string | null) => { try { return JSON.parse(s ?? "null"); } catch { return null; } };
/** What this device tells the account, or null when there is nothing worth telling. */
export const markToSend = (key: string, value: string | null) => (value !== null && MARKS[key].worth(parse(value)) ? value : null);
/** This device's mark joined with the account's. A damaged side counts as empty. */
export function joinMark(key: string, mine: string | null, theirs: string, now = new Date()) {
  const a = parse(mine), b = parse(theirs), out = b === null ? a : a === null ? MARKS[key].join(b, b, now) : MARKS[key].join(a, b, now);
  return out === null ? null : JSON.stringify(out);
}

/** A plan changed on two devices at once: the text of this device, with every task ticked on either one. */
export function joinPlan(mine: any, theirs: any) {
  if (!Array.isArray(mine?.tasks) || !Array.isArray(theirs?.tasks)) return mine;
  const done = new Set(theirs.tasks.filter((t: any) => t?.done).map((t: any) => t.id));
  return { ...mine, tasks: mine.tasks.map((t: any) => (done.has(t.id) && !t.done ? { ...t, done: true } : t)) };
}
