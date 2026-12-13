// Practice question bank, saved on this device. Practice gives no XP or coins.
export type Question = { id: string; subject: string; topic: string; stem: string; choices: string[]; correct: number; explanation: string };
type Store = Pick<Storage, "getItem" | "setItem">;
const KEY = "medquest.practice.v1";
export const MIN_CHOICES = 2, MAX_CHOICES = 6;

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
/** A clean question, or null when it is not usable. */
export function clean(q: Partial<Question>): Question | null {
  const choices = Array.isArray(q.choices) ? q.choices.map(c => text(c, 300)) : [];
  const subject = text(q.subject, 60), topic = text(q.topic, 80), stem = text(q.stem, 2000);
  if (!subject || !topic || !stem || choices.length < MIN_CHOICES || choices.length > MAX_CHOICES || choices.some(c => !c)) return null;
  if (!Number.isInteger(q.correct) || q.correct! < 0 || q.correct! >= choices.length) return null;
  return { id: text(q.id, 40) || newId(), subject, topic, stem, choices, correct: q.correct!, explanation: text(q.explanation, 3000) };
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
export const removeQuestion = (storage: Store, id: string) => save(storage, readBank(storage).filter(q => q.id !== id));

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
