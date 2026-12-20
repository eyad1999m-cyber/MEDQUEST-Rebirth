// Monster battle rules: a correct answer is the doctor's hit, a wrong one is the monster's.
// The question count picks the monster and is its HP: every right answer is one hit. Always 3 hearts.
import type { Theme } from "./sfx";
export type Monster = { id: string; name: string; rank: "Normal" | "Mini boss" | "Boss"; upTo: number; background: string; art: boolean; theme: Theme };
const _ = null;
export const monsters: Monster[] = [
  { id: "staph", name: "Staph Slime", rank: "Normal", upTo: 20, background: "bg-staph", art: true,
    // Bubbly, sticky cave groove in D minor: plucks that slide down like dripping slime.
    theme: { bpm: 96, root: 73.4, bass: [0, 0, -2, -4], arp: [0, _, 3, _, 7, 5, _, 3], lead: "triangle", drone: "sine", cutoff: 1400, bubble: true } },
  { id: "phage", name: "Phage Titan", rank: "Normal", upTo: 40, background: "bg-phage", art: false,
    theme: { bpm: 112, root: 55, bass: [0, 0, 1, 0], arp: [0, 0, 12, _, 0, 7, _, 6], lead: "square", drone: "sawtooth", cutoff: 1100 } },
  { id: "wraith", name: "Arrhythmia Wraith", rank: "Mini boss", upTo: 60, background: "bg-wraith", art: false,
    // Skipped and doubled beats, like an arrhythmia.
    theme: { bpm: 72, root: 82.4, bass: [0, -1, 0, 3], arp: [0, _, _, 0, 0, _, 11, _], lead: "sine", drone: "sine", cutoff: 900 } },
  { id: "knight", name: "Tubercle Knight", rank: "Mini boss", upTo: 80, background: "bg-knight", art: false,
    theme: { bpm: 84, root: 65.4, bass: [0, 0, -4, -2], arp: [0, _, 0, 3, 7, _, 3, _], lead: "sawtooth", drone: "triangle", cutoff: 1000 } },
  { id: "cyst", name: "Cerebral Cyst Lord", rank: "Boss", upTo: 100, background: "bg-cyst", art: false,
    theme: { bpm: 124, root: 61.7, bass: [0, 1, 0, -1], arp: [0, 12, 0, 13, 0, 7, 6, _], lead: "sawtooth", drone: "sawtooth", cutoff: 1600 } },
];
export const maxQuestions = 100;
export const monsterFor = (questions: number) => monsters.find((m) => questions <= m.upTo) ?? monsters[monsters.length - 1];
export const hearts = 3;
export type Fight = { questions: number; hp: number; monsterHp: number; hearts: number; maxHearts: number; answered: number; correct: number; damage: number; shield: boolean; result: "won" | "lost" | null };
export function startFight(questions: number): Fight {
  return { questions, hp: questions, monsterHp: questions, hearts, maxHearts: hearts, answered: 0, correct: 0, damage: 0, shield: false, result: null };
}
export function answer(f: Fight, correct: boolean): Fight {
  if (f.result) return f;
  const blocked = !correct && f.shield,
    monsterHp = f.monsterHp - (correct ? 1 : 0),
    hearts = f.hearts - (correct || blocked ? 0 : 1);
  return { ...f, monsterHp, hearts, shield: f.shield && !blocked, answered: f.answered + 1, correct: f.correct + (correct ? 1 : 0), damage: f.damage + (correct || blocked ? 0 : 1), result: monsterHp <= 0 ? "won" : hearts <= 0 ? "lost" : null };
}

// Helpers bought in the Shop (src/shop/helpers.ts); every count starts at 0.
export const items = [
  { id: "hint", name: "Hint", about: "Removes one wrong answer and shows the source lecture" },
  { id: "fifty", name: "Remove two", about: "Removes two wrong answers" },
  { id: "shield", name: "Shield", about: "Your next wrong answer costs no heart" },
  { id: "heart", name: "Extra heart", about: "Adds one heart" },
] as const;
export type Item = (typeof items)[number]["id"];
const itemKey = "medquest.items.v1";
export function readItems(storage: Pick<Storage, "getItem">): Record<Item, number> {
  const out = { hint: 0, fifty: 0, shield: 0, heart: 0 };
  try {
    const d = JSON.parse(storage.getItem(itemKey) ?? "null");
    for (const k of Object.keys(out) as Item[]) if (Number.isInteger(d?.[k]) && d[k] > 0) out[k] = d[k];
  } catch { /* damaged record: start again */ }
  return out;
}
export function spendItem(storage: Pick<Storage, "getItem" | "setItem">, id: Item) {
  const d = readItems(storage);
  if (d[id] < 1) return false;
  d[id]--;
  try { storage.setItem(itemKey, JSON.stringify(d)); } catch { return false; }
  return true;
}
// Effect of an item on the fight. Hint and Remove two only change which choices show, so they return f unchanged.
export function applyItem(f: Fight, id: Item): Fight {
  if (f.result) return f;
  if (id === "shield") return { ...f, shield: true };
  if (id === "heart") return { ...f, hearts: f.hearts + 1, maxHearts: Math.max(f.maxHearts, f.hearts + 1) };
  return f;
}
// Wrong choices to hide: hint hides one, remove two hides two. Deterministic so a re-render keeps the same ones.
export const hiddenChoices = (correct: number, removed: number) => [0, 1, 2, 3].filter((i) => i !== correct).slice(0, removed);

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

// Result screen numbers. Stars for a win: 3 with no heart lost, 2 with one, 1 with two; 0 for a loss.
export function score(f: Fight) {
  const correct = f.correct, accuracy = f.answered ? correct / f.answered : 0;
  return { correct, answered: f.answered, accuracy, stars: f.result !== "won" ? 0 : Math.max(1, 3 - (f.answered - correct)) };
}
