// The recitation test. The AI only writes down what it heard; this file compares it with the mushaf, so the AI never decides what the right words are.
import { ayahs } from "./text.ts";

export const RECITE_SYSTEM = "You write down recordings of one person reciting Arabic from memory. You are a listener, not a teacher.";
// The times keep it on the sound: without them it more often filled in an ayah that was skipped, or put swapped ayahs back in order.
export const RECITE_PROMPT = "Write down exactly the Arabic words you hear in this recording. The speaker makes mistakes: skipped words, skipped sentences, wrong words, repeated words, wrong order. Never complete, reorder or correct anything from your own knowledge: a word that was not said must not be written. Write [?] for a part you cannot make out. If nobody speaks, write only [?]. Output only the words, without diacritics, one phrase per line, each line starting with the time it begins as [mm:ss].";

/** ok; near: one letter apart (his slip, or the AI's); wrong: another word; missed; left: after the last word he said. */
export type Mark = "ok" | "near" | "wrong" | "missed" | "left";
export type Word = { text: string; mark: Mark; heard?: string };
export type Checked = { ayahs: Word[][]; extra: string[] };

/** A word's letters without marks and without the letters that the mushaf and everyday spelling write differently (alef, hamza, silent waw). */
export const letters = (word: string) => word.normalize("NFD")
  .replace(/^ي\u064e?ـ?\u0670/, "") // "O ..." is part of the word in the mushaf and a word of its own elsewhere
  .replace(/و(?=\u0670)|ي(?=[\u064b-\u0652]*\u0654)/g, "").replace(/\u06e6(?=[ء-ي])/g, "ي").replace(/[^ء-غف-ي]/g, "").replace(/[اٱءى]/g, "").replace(/[ةت]$/, "ه").replace(/لل/g, "ل").replace(/وو/g, "و");

const opening = new Set("أعوذ بالله من الشيطان الرجيم بسم الله الرحمن الرحيم".split(" ").map(letters)); // said before a surah, not a mistake

function apart(a: string, b: string) { // edit distance
  let row = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) row = row.reduce<number[]>((next, _, j) => [...next, j ? Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + +(a[i - 1] !== b[j - 1])) : i], []);
  return row[b.length];
}

/** Compares what the AI heard with the surah, word by word. Undefined when nothing of the surah was heard. */
export function check(n: number, transcript: string): Checked | undefined {
  const said = transcript.split(/[^\u0621-\u065f\u0670-\u06ed]+/).filter((w) => w !== "يا" && letters(w));
  const words = ayahs[n].flatMap((a, ayah) => a.split(" ").map((text) => ({ ayah, text }))), keys = words.map((w) => letters(w.text)), heard = said.map(letters);
  // The cheapest way to line the two up. A near word costs little, and another word in its place costs less than one missed and one extra.
  const same = (i: number, j: number) => (keys[i] === heard[j] ? 0 : keys[i].length > 2 && apart(keys[i], heard[j]) === 1 ? 0.6 : 1.85), repeat = (j: number) => (heard.indexOf(heard[j]) < j ? 0.8 : 1);
  const cost = keys.concat("").map(() => new Array<number>(heard.length + 1).fill(0));
  for (let i = keys.length; i >= 0; i--) for (let j = heard.length; j >= 0; j--) cost[i][j] = j === heard.length ? (keys.length - i) * 0.9 /* stopping early costs a little less than forgetting */ : i === keys.length ? cost[i][j + 1] + repeat(j) : Math.min(cost[i + 1][j + 1] + same(i, j), cost[i + 1][j] + 1, cost[i][j + 1] + repeat(j));
  const out: Word[] = [], extra: string[] = [];
  let i = 0, j = 0, began = false, before = 0, right = 0;
  while (i < keys.length || j < heard.length) {
    const s = i < keys.length && j < heard.length ? same(i, j) : Infinity;
    if (s < Infinity && cost[i][j] === cost[i + 1][j + 1] + s) {
      out.push(s ? { text: words[i].text, mark: s < 1 ? "near" : "wrong", heard: said[j] } : { text: words[i].text, mark: "ok" });
      if (s < 1) { began = true; right++; }
      i++; j++;
    } else if (j === heard.length) out.push({ text: words[i++].text, mark: "left" });
    else if (i < keys.length && cost[i][j] === cost[i + 1][j] + 1) out.push({ text: words[i++].text, mark: "missed" });
    else { if (began || !opening.has(heard[j])) extra.push(said[j]); else before++; j++; }
  }
  if (right < (heard.length - before) / 3 || !right) return undefined; // another text, or words the AI made up from noise
  return { ayahs: ayahs[n].map((_, a) => out.filter((_, k) => words[k].ayah === a)), extra };
}
