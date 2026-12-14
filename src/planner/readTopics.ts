// Topics of a Library book for the Study Plan, read the same ways the rest of the app reads books:
// the PDF's contents or index page (scanBook), then chapter headings on the pages, and for question books
// the chapters of the question bank (scanQuestions) so a lecture is timed by its questions.
import type { PDFDocumentProxy } from "pdfjs-dist";
import { openPdf, pageTexts, scanBook } from "../tutor/pdf";
import { pageHeading, titleCase, topicsFromHeadings, writeBook, type PageLine } from "../bookTopics";
import { readBank, scanQuestions } from "../qbook/bank";
import { splitChapters } from "../qbook/parse";
import type { Shelf } from "../library/shelf";

export type FoundTopic = { title: string; ref?: string; from?: number; to?: number; questions?: number };
export type Found = { source: "contents" | "headings" | "questions" | "scanned" | "none"; topics: FoundTopic[] };

type Item = { str?: string; hasEOL?: boolean; transform?: number[]; width?: number; height?: number };
/** Each line of a page with its font size and its centre across the page. */
async function pageLines(doc: PDFDocumentProxy, n: number): Promise<PageLine[]> {
  const page = await doc.getPage(n), width = page.getViewport({ scale: 1 }).width || 1;
  const lines: { text: string; size: number; left: number; right: number; y: number }[] = [];
  let cur: (typeof lines)[number] | null = null;
  for (const it of (await page.getTextContent()).items as Item[]) {
    const [, , c = 0, d = 0, x = 0, y = 0] = it.transform ?? [], size = it.height || Math.hypot(c, d);
    if (!cur || Math.abs(cur.y - y) > Math.max(2, size * 0.6)) lines.push(cur = { text: "", size: 0, left: x, right: x, y });
    cur.text += it.str ?? "";
    if ((it.str ?? "").trim()) { cur.size = Math.max(cur.size, size); cur.left = Math.min(cur.left, x); cur.right = Math.max(cur.right, x + (it.width ?? 0)); }
    if (it.hasEOL) cur = null;
  }
  return lines.map(l => ({ text: l.text, size: l.size, center: (l.left + l.right) / 2 / width }));
}

/** Chapter headings page by page: a large centred title at the top of a page, or a heading right above question 1. */
async function headingTopics(doc: PDFDocumentProxy) {
  const texts = await pageTexts(doc);
  if (texts.every(t => !t.trim())) return null; // scanned: no text layer
  const heads = await Promise.all(texts.map(async (t, i) => pageHeading(await pageLines(doc, i + 1)) ?? (splitChapters(t)[0]?.heading || null)));
  return topicsFromHeadings(heads, doc.numPages);
}

export async function readTopics(file: { id: string; name: string; bytes: ArrayBuffer }, shelf: Shelf, subject: string): Promise<Found> {
  if (shelf === "questions") {
    const have = readBank()[file.id]?.chapters ?? await scanQuestions(file.id, file.name, file.bytes, subject).catch(() => []);
    const list = have.filter(c => c.questions.length);
    if (list.length) return { source: "questions", topics: list.map(c => ({ title: /[a-z]/.test(c.title) ? c.title : titleCase(c.title), questions: c.questions.length })) };
  }
  const book = await scanBook(file.id, file.name, file.bytes);
  if (book.topics.length) return { source: "contents", topics: book.topics.map(t => ({ title: t.title, ref: t.id, from: t.from, to: t.to })) };
  const doc = await openPdf(file.bytes);
  try {
    const topics = await headingTopics(doc);
    if (!topics) return { source: "scanned", topics: [] };
    if (!topics.length) return { source: "none", topics: [] };
    writeBook({ ...book, topics }); // Professor AI and Focus Lab see the same topics
    return { source: "headings", topics: topics.map(t => ({ title: t.title, ref: t.id, from: t.from, to: t.to })) };
  } finally { doc.loadingTask.destroy(); }
}
