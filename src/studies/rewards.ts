// Coins and XP for topics the student confirms. Each topic pays once per tier, however often the mark is toggled.
// Pure, so it runs in node tests. Coins join the wallet balance; XP is a total for the level system to read.
export const STUDY_COINS_PER_PAGE = 2, STUDY_XP_PER_PAGE = 1;
/** Mastering pays twice the studied rate again, on top of the studied reward. */
export const MASTER_FACTOR = 2;
const KEY = "medquest.studyrewards.v1";
/** Running totals, rewritten on every payment, so the wallet can read the coins without importing this file. */
const TOTALS = "medquest.studytotals.v1";

export type Paid = Record<string, { studied?: number; mastered?: number }>; // topic key -> pages it was paid for
export type Reward = { coins: number; xp: number };

export function readPaid(storage: Pick<Storage, "getItem">): Paid {
  try {
    const raw = JSON.parse(storage.getItem(KEY) ?? "{}"), out: Paid = {};
    const pages = (n: unknown) => (Number.isSafeInteger(n) && (n as number) > 0 ? (n as number) : undefined);
    for (const [k, v] of Object.entries(raw ?? {}) as [string, any][]) if (v && typeof v === "object") out[k] = { studied: pages(v.studied), mastered: pages(v.mastered) };
    return out;
  } catch { return {}; }
}
export const rewardFor = (kind: "studied" | "mastered", pages: number): Reward => {
  const n = Math.max(0, Math.floor(pages)), f = kind === "mastered" ? MASTER_FACTOR : 1;
  return { coins: n * STUDY_COINS_PER_PAGE * f, xp: n * STUDY_XP_PER_PAGE * f };
};
const sum = (paid: Paid): Reward => Object.values(paid).reduce((t, p) => {
  for (const kind of ["studied", "mastered"] as const) if (p[kind]) { const r = rewardFor(kind, p[kind]!); t.coins += r.coins; t.xp += r.xp; }
  return t;
}, { coins: 0, xp: 0 });
export const studyCoins = (storage: Pick<Storage, "getItem">) => sum(readPaid(storage)).coins;
export const studyXP = (storage: Pick<Storage, "getItem">) => sum(readPaid(storage)).xp;

/** Pays the tier if this topic was never paid for it; returns what was paid, or null. Mastered pays studied first if missed. */
export function claimStudy(storage: Storage, key: string, kind: "studied" | "mastered", pages: number): Reward | null {
  if (!Number.isSafeInteger(pages) || pages <= 0) return null;
  const paid = readPaid(storage), p = { ...paid[key] }, total: Reward = { coins: 0, xp: 0 };
  for (const k of kind === "mastered" ? (["studied", "mastered"] as const) : (["studied"] as const)) {
    if (p[k]) continue;
    p[k] = pages;
    const r = rewardFor(k, pages); total.coins += r.coins; total.xp += r.xp;
  }
  if (!total.coins) return null;
  const all = { ...paid, [key]: p };
  try { storage.setItem(KEY, JSON.stringify(all)); storage.setItem(TOTALS, JSON.stringify(sum(all))); } catch { return null; } // not saved, so not paid
  return total;
}
