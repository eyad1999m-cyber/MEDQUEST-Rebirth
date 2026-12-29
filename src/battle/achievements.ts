// Battle achievements: each has three stars at rising counts, and each star is claimed once for its reward.
// Only wins of at least minQuestions count, so one-question fights cannot farm them.
export const minQuestions = 5;
const key = "medquest.battle.record.v1";
export type BattleRecord = { wins: Record<string, number>; noHelp: number; flawless: number; oneHit: number; restored: number; flawlessBy: Record<string, number>; soloBy: Record<string, number>; claimed: Record<string, number> };
type Store = Pick<Storage, "getItem" | "setItem">;
const count = (n: unknown) => (Number.isInteger(n) && (n as number) > 0 ? (n as number) : 0);
const counts = (o: unknown) => Object.fromEntries(Object.entries(o && typeof o === "object" ? o : {}).map(([k, v]) => [k, count(v)]).filter(([, v]) => v));
export function readRecord(storage: Pick<Storage, "getItem">): BattleRecord {
  let r: Partial<BattleRecord> = {};
  try { r = JSON.parse(storage.getItem(key) ?? "null") ?? {}; } catch { /* damaged record: start again */ }
  return { wins: counts(r.wins), noHelp: count(r.noHelp), flawless: count(r.flawless), oneHit: count(r.oneHit), restored: count(r.restored), flawlessBy: counts(r.flawlessBy), soloBy: counts(r.soloBy), claimed: counts(r.claimed) };
}
export const writeRecord = (storage: Store, r: BattleRecord) => save(storage, r);
const save = (storage: Store, r: BattleRecord) => { try { storage.setItem(key, JSON.stringify(r)); } catch { /* storage blocked */ } };

export function recordWin(storage: Store, win: { monster: string; questions: number; damage: number; usedItems: boolean }) {
  if (win.questions < minQuestions) return;
  const r = readRecord(storage);
  r.wins[win.monster] = (r.wins[win.monster] ?? 0) + 1;
  if (!win.usedItems) { r.noHelp++; r.soloBy[win.monster] = (r.soloBy[win.monster] ?? 0) + 1; }
  if (win.damage === 0) { r.flawless++; r.flawlessBy[win.monster] = (r.flawlessBy[win.monster] ?? 0) + 1; }
  if (win.damage <= 1) r.oneHit++;
  save(storage, r);
}

// Revenge Mode: one memory restored = all its shards placed.
export function recordRestore(storage: Store) {
  const r = readRecord(storage);
  r.restored++;
  save(storage, r);
}

export type Achievement = { id: string; name: string; about: string; progress: number; tiers: readonly [number, number, number]; claimed: number; stars: number };
export const rewards = [{ xp: 50, coins: 25, pills: 2 }, { xp: 150, coins: 75, pills: 5 }, { xp: 400, coins: 200, pills: 12, boost: true }] as const;
// monsters are passed in (not imported) so node tests can load this file without a bundler.
export function achievements(r: BattleRecord, monsters: { id: string; name: string }[]): Achievement[] {
  const list: Omit<Achievement, "claimed" | "stars">[] = [
    ...monsters.map((m) => ({ id: `defeat-${m.id}`, name: `${m.name} slayer`, about: `Defeat ${m.name}`, progress: r.wins[m.id] ?? 0, tiers: [1, 50, 100] as const })),
    { id: "no-help", name: "On my own", about: "Win without using a helper", progress: r.noHelp, tiers: [1, 10, 25] },
    { id: "flawless", name: "Untouchable", about: "Win without taking any damage", progress: r.flawless, tiers: [1, 10, 25] },
    { id: "one-hit", name: "Barely scratched", about: "Win taking one damage at most", progress: r.oneHit, tiers: [1, 10, 25] },
    { id: "restored", name: "Memory restorer", about: "Restore a memory in Revenge Mode", progress: r.restored, tiers: [1, 10, 25] },
  ];
  return list.map((a) => ({ ...a, stars: a.tiers.filter((t) => a.progress >= t).length, claimed: r.claimed[a.id] ?? 0 }));
}
// Claims the next unclaimed star; returns its reward, or null when no star is waiting.
export function claim(storage: Store, id: string, monsters: { id: string; name: string }[]) {
  const r = readRecord(storage), a = achievements(r, monsters).find((x) => x.id === id);
  if (!a || a.claimed >= a.stars) return null;
  r.claimed[id] = a.claimed + 1;
  save(storage, r);
  return rewards[a.claimed];
}
