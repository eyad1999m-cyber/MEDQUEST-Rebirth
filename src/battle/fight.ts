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
