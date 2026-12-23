// Questions read from Library question books, kept per chapter so the games can use them.
import { parseQuestions, splitChapters, type BookQuestion } from "./parse.ts";
import type { BookTopic } from "../bookTopics";

export type Chapter = { title: string; questions: BookQuestion[] };
/** file id -> its subject and chapters. shortcut: localStorage (~5 MB, a few thousand questions); move to IndexedDB if books outgrow it. */
export type Bank = Record<string, { subject: string; chapters: Chapter[]; reader?: number }>;
/** Raise when the parser gets better: the Library then reads older books again. */
export const READER = 2;
const KEY = "medquest.qbank.v5";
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
  // A heading seen again later in the book (e.g. "Endocrine") joins its first chapter, keeping book order.
  // Each part is parsed alone so a chapter's answer key ("1 D 2 B …") only answers that chapter.
  for (const part of splitChapters(texts.join("\n"))) {
    const title = clean(part.heading) || fallback, have = out.find((c) => c.title.toLowerCase() === title.toLowerCase());
    if (have) have.questions.push(...parseQuestions(part.text));
    else out.push({ title, questions: parseQuestions(part.text) });
  }
  return out.filter((c) => c.questions.length); // e.g. a contents table read as a heading
}

export function saveQuestions(fileId: string, subject: string, list: Chapter[], storage: Storage = localStorage) {
  const bank = readBank(storage);
  bank[fileId] = { subject, chapters: list.map(({ title, questions }) => ({ title, questions })), reader: READER };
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

/** subject -> lecture name -> questions, over all books; a repeated chapter name gets " (2)", even in another subject. */
export function bySubject(bank: Bank) {
  const out: Record<string, Record<string, BookQuestion[]>> = {}, used = new Set<string>();
  for (const { subject, chapters } of Object.values(bank)) {
    const s = (out[subject] ??= {});
    for (const c of chapters) {
      // Unique over every subject: games look a lecture's questions up by its name alone.
      let name = c.title, n = 2;
      while (used.has(name)) name = `${c.title} (${n++})`;
      used.add(name);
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

type Item = { str?: string; hasEOL?: boolean; transform?: number[] };
type Annot = { subtype?: string; contents?: string; contentsObj?: { str?: string }; rect?: number[] };
/** A page's text with answer letters that were added as notes in the margin (FreeText annotations,
 *  e.g. a red "E") put on their own line under the option line just above them. */
export function pageWithAnswers(items: Item[], annots: Annot[]) {
  const lines: { text: string; y: number }[] = [];
  let cur: { text: string; y: number } | null = null;
  for (const it of items) {
    if (!cur) lines.push(cur = { text: "", y: it.transform?.[5] ?? 0 });
    cur.text += it.str ?? "";
    if (it.hasEOL) cur = null;
  }
  for (const a of annots) {
    const letter = (a.contentsObj?.str ?? a.contents ?? "").trim();
    if (a.subtype !== "FreeText" || !/^[a-e]$/i.test(letter) || !a.rect) continue;
    const y = (a.rect[1] + a.rect[3]) / 2, at = lines.reduce((n, l, i) => (l.y > y ? i : n), -1);
    lines.splice(at + 1, 0, { text: letter, y });
  }
  return lines.map((l) => l.text).join("\n");
}

/** Reads a question book: its chapters and the questions in each. */
export async function scanQuestions(fileId: string, fileName: string, bytes: ArrayBuffer, subject: string) {
  const { scanBook, openPdf } = await import("../tutor/pdf");
  const book = await scanBook(fileId, fileName, bytes), doc = await openPdf(bytes);
  try {
    const texts = await Promise.all(Array.from({ length: doc.numPages }, async (_, i) => {
      const page = await doc.getPage(i + 1);
      return pageWithAnswers((await page.getTextContent()).items as Item[], (await page.getAnnotations()) as Annot[]);
    }));
    const list = chapters(texts, book.topics, fileName.replace(/\.pdf$/i, ""));
    saveQuestions(fileId, subject, list);
    return list;
  } finally { doc.loadingTask.destroy(); }
}
