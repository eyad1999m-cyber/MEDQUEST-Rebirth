// Questions read from Library question books, kept per chapter so the games can use them.
import { parseQuestions, type BookQuestion } from "./parse.ts";
import type { BookTopic } from "../bookTopics";

export type Chapter = { title: string; questions: BookQuestion[] };
/** file id -> its subject and chapters. shortcut: localStorage (~5 MB, a few thousand questions); move to IndexedDB if books outgrow it. */
export type Bank = Record<string, { subject: string; chapters: Chapter[] }>;
const KEY = "medquest.qbank.v2";
/** Fired on window after the bank changes. */
export const QBANK_EVENT = "medquest:qbank";

export function readBank(storage: Pick<Storage, "getItem"> = localStorage): Bank {
  try { return JSON.parse(storage.getItem(KEY) ?? "{}") ?? {}; } catch { return {}; }
}

/** Chapter title as a game lecture id: ids are "lecture:sample-N", so no ":" inside. */
const clean = (s: string) => s.replace(/:/g, " -").replace(/\s+/g, " ").trim().slice(0, 80);

/** Questions per chapter. Chapters come from the book's topics when they have real names; otherwise
 *  (no contents, or bookmarks like "Blank Page") a new chapter starts wherever numbering restarts at 1,
 *  named by the heading line above question 1. */
export function chapters(texts: string[], topics: BookTopic[], fallback: string): Chapter[] {
  const named = new Set(topics.map((t) => t.title.toLowerCase())).size > topics.length / 2;
  if (named) return topics.map((t) => ({ title: clean(t.title), questions: parseQuestions(texts.slice(t.from - 1, t.to).join("\n")) }));
  const out: Chapter[] = [];
  for (const q of parseQuestions(texts.join("\n"))) {
    if (q.no === 1 || !out.length) out.push({ title: clean(q.heading ?? "") || `${fallback} ${out.length + 1}`, questions: [] });
    out[out.length - 1].questions.push(q);
  }
  return out;
}

export function saveQuestions(fileId: string, subject: string, list: Chapter[], storage: Storage = localStorage) {
  const bank = readBank(storage);
  bank[fileId] = { subject, chapters: list.map(({ title, questions }) => ({ title, questions })) };
  try { storage.setItem(KEY, JSON.stringify(bank)); } catch { return false; }
  window.dispatchEvent(new Event(QBANK_EVENT));
  return true;
}
export function dropQuestions(fileId: string, storage: Storage = localStorage) {
  const bank = readBank(storage);
  if (!bank[fileId]) return;
  delete bank[fileId];
  storage.setItem(KEY, JSON.stringify(bank));
  window.dispatchEvent(new Event(QBANK_EVENT));
}

/** subject -> lecture name -> questions, over all books; a repeated chapter name gets " (2)". */
export function bySubject(bank: Bank) {
  const out: Record<string, Record<string, BookQuestion[]>> = {};
  for (const { subject, chapters } of Object.values(bank)) {
    const s = (out[subject] ??= {});
    for (const c of chapters) {
      let name = c.title, n = 2;
      while (s[name]) name = `${c.title} (${n++})`;
      s[name] = c.questions;
    }
  }
  return out;
}

/** A game row (stem, right answer, 3 wrong, explanation), or null when the answer is unknown or there are under 4 choices. */
export function toRow(q: BookQuestion): [string, string, string, string, string, string] | null {
  if (q.answer === null || q.choices.length < 4) return null;
  const wrong = q.choices.filter((_, i) => i !== q.answer).slice(0, 3);
  return [q.stem, q.choices[q.answer], wrong[0], wrong[1], wrong[2], q.explanation || "Answer from the question book."];
}

/** Reads a question book: its chapters (by the study-book index rules) and the questions in each. */
export async function scanQuestions(fileId: string, fileName: string, bytes: ArrayBuffer, subject: string) {
  const { scanBook, openPdf, pageTexts } = await import("../tutor/pdf");
  const book = await scanBook(fileId, fileName, bytes), doc = await openPdf(bytes);
  try {
    const list = chapters(await pageTexts(doc), book.topics, fileName.replace(/\.pdf$/i, ""));
    saveQuestions(fileId, subject, list);
    return list;
  } finally { doc.loadingTask.destroy(); }
}
