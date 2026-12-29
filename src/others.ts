// What the student's other devices counted (kept by cloud/studySync.ts). No imports, so anything may read it.
export type Count = { xp: number; total: number; correct: number };
export const OTHERS = "medquest.sync.others.v1", FOREIGN = "medquest.sync.foreign.v1";
const json = (storage: Pick<Storage, "getItem">, key: string) => { try { return JSON.parse(storage.getItem(key) ?? "null"); } catch { return null; } };
const whole = (n: unknown) => (Number.isSafeInteger(n) && (n as number) > 0 ? (n as number) : 0);
export function others(storage: Pick<Storage, "getItem">): Count {
  const sum = { xp: 0, total: 0, correct: 0 };
  for (const c of Object.values((json(storage, OTHERS) ?? {}) as Record<string, Partial<Count>>)) {
    sum.xp += whole(c?.xp); sum.total += whole(c?.total); sum.correct += Math.min(whole(c?.correct), whole(c?.total));
  }
  return sum;
}
/** Study sessions that came from another device: their coins are already on the account, so they earn none here. */
export const foreign = (storage: Pick<Storage, "getItem">): string[] => { const a = json(storage, FOREIGN); return Array.isArray(a) ? a : []; };
