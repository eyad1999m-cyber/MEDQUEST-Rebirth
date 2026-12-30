// Questions read from Library question books, kept per chapter so the games can use them.
import { HEAD, parseQuestions, splitChapters, START, writeMark, type BookQuestion, type Level, type Mark } from "./parse.ts";
import { pageColours } from "./highlight.ts";
import type { BookTopic } from "../bookTopics";

export type Chapter = { title: string; questions: BookQuestion[] };
/** file id -> its subject and chapters. shortcut: localStorage (~5 MB, a few thousand questions); move to IndexedDB if books outgrow it. */
export type Bank = Record<string, { subject: string; chapters: Chapter[]; reader?: number; version?: number }>;
/** Raise when the parser gets better: the Library then reads older books again. */
export const READER = 4;
const KEY = "medquest.qbank.v5";
/** Fired on window after the bank changes. */
export const QBANK_EVENT = "medquest:qbank";

export function readBank(storage: Pick<Storage, "getItem"> = localStorage): Bank {
  try { return JSON.parse(storage.getItem(KEY) ?? "{}") ?? {}; } catch { return {}; }
}

/** Chapter title as a game lecture id: ids are "lecture:sample-N", so no ":" inside. */
const clean = (s: string) => s.replace(/:/g, " -").replace(/\s+/g, " ").trim().slice(0, 80);

/** Questions per chapter. Chapters titled on the page with their question count win; else they come from the book's topics when they have real names; otherwise
 *  (no contents, or bookmarks like "Blank Page") a new chapter starts wherever numbering restarts at 1,
 *  named by the heading line above question 1. */
export function chapters(texts: string[], topics: BookTopic[], fallback: string): Chapter[] {
  const named = new Set(topics.map((t) => t.title.toLowerCase())).size > topics.length / 2;
  if (named && !texts.some((t) => t.includes(HEAD))) return topics.map((t) => ({ title: clean(t.title), questions: parseQuestions(texts.slice(t.from - 1, t.to).join("\n")) }));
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

export function saveQuestions(fileId: string, subject: string, list: Chapter[], version?: number, storage: Storage = localStorage) {
  const bank = readBank(storage);
  bank[fileId] = { subject, chapters: list.map(({ title, questions }) => ({ title, questions })), reader: READER, ...(version && { version }) };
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

/** A game row (stem, right answer, 3 wrong, explanation, mark), or null when the answer is unknown or there are under 4 choices. */
export function toRow(q: BookQuestion): [string, string, string, string, string, string, Mark?] | null {
  if (q.answer === null || q.choices.length < 4) return null;
  const wrong = q.choices.filter((_, i) => i !== q.answer).slice(0, 3);
  return [q.stem, q.choices[q.answer], wrong[0], wrong[1], wrong[2], q.explanation || "Answer from the question book.", q.mark];
}

type Item = { str?: string; hasEOL?: boolean; transform?: number[]; width?: number; height?: number };
type Annot = { subtype?: string; contents?: string; contentsObj?: { str?: string }; rect?: number[] };
/** Left, bottom, right, top in PDF units. */
export type Box = [number, number, number, number];
type Line = { text: string; y: number; items: Item[] };

const LATIN_START = /^\s*(?:\(?(?:\d+|[a-e])\s*[.)\-]|ans(?:wer)?\b)/i;
const SWAP: Record<string, string> = { "(": ")", ")": "(", "[": "]", "]": "[" };
/** A line's text. Browsers print Arabic into PDFs one drawn letter at a time from left to right, so an Arabic line
 *  is put back in reading order, with normal letters and brackets facing the right way. */
function lineText(items: Item[]) {
  const text = items.map((i) => i.str ?? "").join("");
  if (!/[\uFB50-\uFDFF\uFE70-\uFEFC]/.test(text) || LATIN_START.test(text)) return text;
  return [...items].sort((a, b) => (b.transform?.[4] ?? 0) - (a.transform?.[4] ?? 0)).map((i) => SWAP[i.str ?? ""] ?? i.str ?? "").join("").normalize("NFKC");
}
/** Where a line's words are, leaving out its first `skip` letters (the question number). */
function boxOf(items: Item[], skip: number): Box {
  const box: Box = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { str = "", transform: t, width = 0, height = 0 } of items) {
    const cut = Math.min(skip, str.length);
    skip -= cut;
    if (!t || !height || cut === str.length) continue;
    box[0] = Math.min(box[0], t[4] + (width * cut) / str.length); box[1] = Math.min(box[1], t[5]);
    box[2] = Math.max(box[2], t[4] + width); box[3] = Math.max(box[3], t[5] + height);
  }
  return box;
}
/** The badge line some files print above a question: "مهم جدًا احتمال تقريبًا 64% جه 5 مرات". */
const BADGE = /^(?:مهم|اتكرر|تكرر|متكرر|مكرر|احتمال|high[- ]yield|repeated|important)/i;
function figures(badge: string): Partial<Mark> {
  const s = badge.replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x660));
  const percent = Number(s.match(/(\d{1,3})\s*[%٪]|[%٪]\s*(\d{1,3})/)?.slice(1).find(Boolean) ?? NaN);
  const times = /مرتين|twice/i.test(s) ? 2 : Number(s.match(/(\d{1,3})\s*(?:مرات|مرة|times)/i)?.[1] ?? NaN);
  return { ...(percent <= 100 && { percent }), ...(times > 0 && { times }) };
}
const COUNT = /^\d+ questions?$/i;

/** A page's text with answer letters that were added as notes in the margin (FreeText annotations,
 *  e.g. a red "E") put on their own line under the option line just above them. A question whose text is
 *  highlighted (colourAt) gets its mark, and a title with "11 questions" beside it becomes a chapter heading. */
export function pageWithAnswers(items: Item[], annots: Annot[], colourAt?: (box: Box) => Level | undefined) {
  const lines: Line[] = [];
  let cur: Line | null = null;
  for (const it of items) {
    if (!cur) lines.push(cur = { text: "", y: it.transform?.[5] ?? 0, items: [] });
    cur.items.push(it);
    if (it.hasEOL) cur = null;
  }
  // The title and its count can be far apart in the file, so they are matched by height on the page.
  const heads = items.filter((i) => COUNT.test(i.str?.trim() ?? "")).flatMap((c) => {
    const y = c.transform?.[5] ?? 0, title = items.filter((i) => i !== c && i.str?.trim() && Math.abs((i.transform?.[5] ?? Infinity) - y) < 4);
    return title.length && title.every((i) => /^[A-Za-z]/.test(i.str!.trim())) ? [{ y, all: [c, ...title], text: HEAD + title.map((i) => i.str!.trim()).join(" ") }] : [];
  });
  const used = new Set(heads.flatMap((h) => h.all));
  for (const l of lines) l.text = lineText(l.items = l.items.filter((i) => !used.has(i)));
  lines.forEach((l, i) => {
    const start = l.text.match(START);
    if (!start?.[2]) return;
    const above = lines.slice(0, i).reverse().find((x) => x.text.trim()), badge = above && BADGE.test(above.text.trim()) ? above : null, found = figures(badge?.text ?? "");
    const level = colourAt?.(boxOf(l.items, l.text.length - start[2].length));
    if (level) l.text = l.text.slice(0, l.text.length - start[2].length) + writeMark({ level, ...found }) + start[2];
    if (badge && (level || found.percent || found.times)) badge.text = ""; // it is about this question, not the end of the one before
  });
  for (const h of heads) {
    const first = lines.reduce((best, l, i) => (START.test(l.text) && l.y < h.y && (best < 0 || l.y > lines[best].y) ? i : best), -1);
    lines.splice(first < 0 ? lines.length : first, 0, { text: h.text, y: h.y, items: [] });
  }
  for (const a of annots) {
    const letter = (a.contentsObj?.str ?? a.contents ?? "").trim();
    if (a.subtype !== "FreeText" || !/^[a-e]$/i.test(letter) || !a.rect) continue;
    const y = (a.rect[1] + a.rect[3]) / 2, at = lines.reduce((n, l, i) => (l.y > y ? i : n), -1);
    lines.splice(at + 1, 0, { text: letter, y, items: [] });
  }
  return lines.map((l) => l.text).join("\n");
}

const reading = new Map<string, Promise<Chapter[]>>();
/** Reads a question book: its chapters and the questions in each. A book already being read is not read twice. */
export function scanQuestions(fileId: string, fileName: string, bytes: ArrayBuffer, subject: string) {
  const job = reading.get(fileId) ?? scan(fileId, fileName, bytes, subject).finally(() => reading.delete(fileId));
  reading.set(fileId, job);
  return job;
}
async function scan(fileId: string, fileName: string, bytes: ArrayBuffer, subject: string) {
  const { scanBook, openPdf } = await import("../tutor/pdf");
  const book = await scanBook(fileId, fileName, bytes), doc = await openPdf(bytes), canvas = document.createElement("canvas");
  try {
    const texts: string[] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i), items = (await page.getTextContent()).items as Item[], annots = (await page.getAnnotations()) as Annot[];
      // Only pages with questions are drawn. A page that cannot be drawn still gives its questions, without marks.
      const colourAt = parseQuestions(pageWithAnswers(items, annots)).length ? await pageColours(page, canvas).catch(() => undefined) : undefined;
      texts.push(pageWithAnswers(items, annots, colourAt));
      page.cleanup();
    }
    const list = chapters(texts, book.topics, fileName.replace(/\.pdf$/i, ""));
    saveQuestions(fileId, subject, list);
    return list;
  } finally { canvas.width = canvas.height = 0; doc.loadingTask.destroy(); }
}
