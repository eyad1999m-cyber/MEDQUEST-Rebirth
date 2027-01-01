// Practice question bank, saved on this device. Practice gives no XP or coins.
import { markGone } from "../cloud/syncGone.ts";
import type { Mark } from "../qbook/parse.ts";
export type Question = { id: string; subject: string; topic: string; stem: string; choices: string[]; correct: number; explanation: string; highlights: string[]; mark?: Mark };
type Store = Pick<Storage, "getItem" | "setItem">;
const KEY = "medquest.practice.v1";
export const MIN_CHOICES = 2, MAX_CHOICES = 10;

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
/** A clean question, or null when it is not usable. */
export function clean(q: Partial<Question>): Question | null {
  const choices = Array.isArray(q.choices) ? q.choices.map(c => text(c, 300)) : [];
  const subject = text(q.subject, 60), topic = text(q.topic, 80), stem = text(q.stem, 2000);
  if (!subject || !topic || !stem || choices.length < MIN_CHOICES || choices.length > MAX_CHOICES || choices.some(c => !c)) return null;
  if (!Number.isInteger(q.correct) || q.correct! < 0 || q.correct! >= choices.length) return null;
  const highlights = Array.isArray(q.highlights) ? [...new Set(q.highlights.map(h => text(h, 300)).filter(Boolean))].slice(0, 30) : [];
  return { id: text(q.id, 40) || newId(), subject, topic, stem, choices, correct: q.correct!, explanation: text(q.explanation, 3000), highlights };
}
export const newId = () => "Q-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export function readBank(storage: Pick<Storage, "getItem">): Question[] {
  try {
    const raw = JSON.parse(storage.getItem(KEY) ?? "[]");
    return Array.isArray(raw) ? raw.flatMap(q => clean(q) ?? []) : [];
  } catch { return []; }
}
const save = (storage: Store, bank: Question[]) => { try { storage.setItem(KEY, JSON.stringify(bank)); return true; } catch { return false; } };
/** Adds a question (or replaces one with the same id). False when it is invalid or storage is full. */
export function addQuestion(storage: Store, q: Partial<Question>) {
  const c = clean(q), bank = readBank(storage), at = c ? bank.findIndex(x => x.id === c.id) : -1;
  if (!c) return false;
  if (at < 0) bank.push(c); else bank[at] = c; // an edit keeps its place
  return save(storage, bank);
}
export const writeBank = (storage: Store, bank: Question[]) => save(storage, bank);
export const removeQuestion = (storage: Store, id: string) => { markGone(storage, "question", [id]); return save(storage, readBank(storage).filter(q => q.id !== id)); };

/** Subjects A–Z, each with its topics A–Z and question counts (case-insensitive grouping). */
export function outline(bank: Question[]) {
  const subjects = new Map<string, { subject: string; topics: Map<string, { topic: string; count: number }> }>();
  for (const q of bank) {
    const s = subjects.get(q.subject.toLowerCase()) ?? { subject: q.subject, topics: new Map() };
    subjects.set(q.subject.toLowerCase(), s);
    const t = s.topics.get(q.topic.toLowerCase()) ?? { topic: q.topic, count: 0 };
    t.count++;
    s.topics.set(q.topic.toLowerCase(), t);
  }
  const az = (a: string, b: string) => a.localeCompare(b);
  return [...subjects.values()].sort((a, b) => az(a.subject, b.subject)).map(s => ({ subject: s.subject, topics: [...s.topics.values()].sort((a, b) => az(a.topic, b.topic)) }));
}
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
/** Questions of a subject, and of one topic when given ("" = all topics). */
export const select = (bank: Question[], subject: string, topic = "") =>
  bank.filter(q => same(q.subject, subject) && (!topic || same(q.topic, topic)));
export function shuffle<T>(items: T[], random = Math.random) {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}
/** Splits text into plain and highlighted parts (longest highlight wins where two overlap). */
export function marked(textIn: string, highlights: string[]) {
  const hit = new Array<boolean>(textIn.length).fill(false), lower = textIn.toLowerCase();
  for (const h of highlights) for (let at = lower.indexOf(h.toLowerCase()); h && at >= 0; at = lower.indexOf(h.toLowerCase(), at + h.length)) hit.fill(true, at, at + h.length);
  const parts: { text: string; mark: boolean }[] = [];
  for (let i = 0; i < textIn.length; i++) {
    const last = parts.at(-1);
    if (last && last.mark === hit[i]) last.text += textIn[i]; else parts.push({ text: textIn[i], mark: hit[i] });
  }
  return parts;
}
/** Adds a highlight, or removes every highlight inside the chosen text when it is already highlighted. */
export function toggleHighlight(highlights: string[], chosen: string) {
  const c = chosen.trim().toLowerCase();
  if (!c) return highlights;
  const inside = highlights.filter(h => c.includes(h.toLowerCase()) || h.toLowerCase().includes(c));
  return inside.length ? highlights.filter(h => !inside.includes(h)) : [...highlights, chosen.trim()];
}

/** Questions read from a Library question book carry "B-" ids; edits and highlights on them are saved here under the same id. */
export const isBook = (id: string) => id.startsWith("B-");
const hash = (s: string) => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 + s.charCodeAt(i)) >>> 0; return h.toString(36); };
type BookChapter = { title: string; questions: { no: number; stem: string; choices: string[]; answer: number | null; explanation: string; mark?: Mark }[] };
/** One book chapter as Practice questions; a saved edit replaces the book's copy. correct = -1 when the book gives no answer. */
export function bookQuestions(fileId: string, subject: string, chapter: BookChapter, saved: Question[]): Question[] {
  const list = chapter.questions.map((b, n) => {
    const id = "B-" + hash(`${fileId}|${chapter.title}|${n}|${b.stem}`);
    return { ...(saved.find(q => q.id === id) ?? { id, subject, topic: chapter.title, stem: b.stem, choices: b.choices, correct: b.answer ?? -1, explanation: b.explanation, highlights: [] }), mark: b.mark }; // the mark is the book's, so an edit never loses it
  });
  // A newer edition adds its new questions at the end of the file, so the ids above stay the same; they are shown in the book's own order.
  const no = new Map(list.map((q, n) => [q, chapter.questions[n].no]));
  return new Set(no.values()).size === list.length ? list.sort((a, b) => no.get(a)! - no.get(b)!) : list; // numbers that restart: the file's order
}
