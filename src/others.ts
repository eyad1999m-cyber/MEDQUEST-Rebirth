// What the student's other devices counted (kept by cloud/studySync.ts). No imports, so anything may read it.
export type Count = { xp: number; total: number; correct: number; days?: unknown }; // days: its activity log (stats.ts), for missions
export const OTHERS = "medquest.sync.others.v1", FOREIGN = "medquest.sync.foreign.v1";
const json = (storage: Pick<Storage, "getItem">, key: string) => { try { return JSON.parse(storage.getItem(key) ?? "null"); } catch { return null; } };
const whole = (n: unknown) => (Number.isSafeInteger(n) && (n as number) > 0 ? (n as number) : 0);
const rows = (storage: Pick<Storage, "getItem">) => Object.values((json(storage, OTHERS) ?? {}) as Record<string, Partial<Count>>);
export const otherDays = (storage: Pick<Storage, "getItem">) => rows(storage).map((c) => c?.days);
export function others(storage: Pick<Storage, "getItem">): Count {
  const sum = { xp: 0, total: 0, correct: 0 };
  for (const c of rows(storage)) {
    sum.xp += whole(c?.xp); sum.total += whole(c?.total); sum.correct += Math.min(whole(c?.correct), whole(c?.total));
  }
  return sum;
}
/** Study sessions that came from another device: their coins are already on the account, so they earn none here. */
export const foreign = (storage: Pick<Storage, "getItem">): string[] => { const a = json(storage, FOREIGN); return Array.isArray(a) ? a : []; };

/** Asks for a sync now, so another device does not offer the same reward again. */
export const SOON = "medquest:sync-soon";
export const soon = () => { if (typeof window !== "undefined") window.dispatchEvent(new Event(SOON)); };
/** Whether this visit already heard from the account. Until then (a minute at most) nothing here rewrites a plan by itself: the copy here may be old. */
export function heardFromAccount(storage: Pick<Storage, "getItem">) {
  if (storage.getItem("medquest.sync.owner.v1") === null || !navigator.onLine || Date.now() - performance.timeOrigin > 60_000) return true;
  return Number(json(storage, "medquest.sync.state.v1")?.at) >= performance.timeOrigin;
}
