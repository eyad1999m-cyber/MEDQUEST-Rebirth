// Monster battle rules: a correct answer is the doctor's hit, a wrong one is the monster's.
export type Monster = { id: string; name: string; rank: "Normal" | "Mini boss" | "Boss"; hp: number; background: string };
export const monsters: Monster[] = [
  { id: "staph", name: "Staph Slime", rank: "Normal", hp: 3, background: "bg-staph" },
];
export const hearts = 3;
export type Fight = { monsterHp: number; hearts: number; answered: number; result: "won" | "lost" | null };
export const startFight = (m: Monster): Fight => ({ monsterHp: m.hp, hearts, answered: 0, result: null });
export function answer(f: Fight, correct: boolean): Fight {
  if (f.result) return f;
  const monsterHp = f.monsterHp - (correct ? 1 : 0), left = f.hearts - (correct ? 0 : 1);
  return { monsterHp, hearts: left, answered: f.answered + 1, result: monsterHp <= 0 ? "won" : left <= 0 ? "lost" : null };
}

// Bestiary: wins per monster on this device. Medals at 1, 5 and 15 wins.
const defeatKey = "medquest.bestiary.v1";
export const medals = [["Bronze", 1], ["Silver", 5], ["Gold", 15]] as const;
export function readDefeats(storage: Pick<Storage, "getItem">): Record<string, number> {
  try {
    const d = JSON.parse(storage.getItem(defeatKey) ?? "null");
    if (d && typeof d === "object" && !Array.isArray(d)) return Object.fromEntries(Object.entries(d).filter(([, n]) => Number.isInteger(n) && (n as number) > 0)) as Record<string, number>;
  } catch { /* damaged record: start again */ }
  return {};
}
export function recordDefeat(storage: Pick<Storage, "getItem" | "setItem">, id: string) {
  const d = readDefeats(storage);
  d[id] = (d[id] ?? 0) + 1;
  try { storage.setItem(defeatKey, JSON.stringify(d)); } catch { /* storage blocked */ }
  return d[id];
}
export const medal = (wins: number) => medals.filter(([, n]) => wins >= n).at(-1)?.[0] ?? null;
export const nextMedal = (wins: number) => medals.find(([, n]) => wins < n) ?? null;

// Result screen numbers. Stars: 3 at 90% accuracy, 2 at 70%, otherwise 1 for a win; 0 for a loss.
export function score(f: Fight, m: Monster) {
  const correct = m.hp - f.monsterHp, accuracy = f.answered ? correct / f.answered : 0;
  return { correct, answered: f.answered, accuracy, stars: f.result !== "won" ? 0 : accuracy >= 0.9 ? 3 : accuracy >= 0.7 ? 2 : 1 };
}
