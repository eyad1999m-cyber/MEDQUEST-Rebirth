// Topics of a Library book for the Study Plan, read the same ways the rest of the app reads books:
// the PDF's contents or index page (scanBook), then chapter headings on the pages, and for question books
// the chapters of the question bank (scanQuestions) so a lecture is timed by its questions.
import type { PDFDocumentProxy } from "pdfjs-dist";
import { openPdf, pageTexts, scanBook } from "../tutor/pdf";
import { pageHeading, titleCase, topicsFromHeadings, readBook, writeBook, type PageLine } from "../bookTopics";
import { readBank, scanQuestions } from "../qbook/bank";
import { splitChapters } from "../qbook/parse";
import type { Shelf } from "../library/shelf";
import { topicsFromAi, type FoundTopic } from "./scanTopics.ts";
export { parsePages, parseTopicList, matchTopics, type FoundTopic } from "./scanTopics.ts";

export type Found = { source: "contents" | "headings" | "questions" | "scanned" | "none" | "ai"; topics: FoundTopic[]; pages?: number };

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
    if (!topics) return { source: "scanned", topics: [], pages: doc.numPages };
    if (!topics.length) return { source: "none", topics: [] };
    writeBook({ ...book, topics }); // Professor AI and Focus Lab see the same topics
    return { source: "headings", topics: topics.map(t => ({ title: t.title, ref: t.id, from: t.from, to: t.to })) };
  } finally { doc.loadingTask.destroy(); }
}

const SCAN_PROMPT = `These are pictures of pages from a scanned medical book (page numbers of the PDF: PAGES).
Find the book's chapters or lectures: from a table of contents if one is shown, otherwise from chapter titles at the top of the pages.
Reply with JSON only: {"topics":[{"title":"Chapter title","page":12}]} in book order. "page" is the page where the chapter starts
(the printed number in a contents table, or the PDF page number above for a title on a page); use null if unknown. No other text.`;

/** Reads a scanned book's topics with the free AI from pictures of up to 4 of its pages. Costs one AI request. */
export async function readScanned(file: { id: string; name: string; bytes: ArrayBuffer }, pages: number[]): Promise<FoundTopic[] | null> {
  const { askAI } = await import("../tutor/aiAccount");
  const doc = await openPdf(file.bytes);
  try {
    const images: string[] = [];
    for (const n of pages.slice(0, 4)) {
      const page = await doc.getPage(n), view = page.getViewport({ scale: Math.min(2, 1400 / page.getViewport({ scale: 1 }).height) });
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(view.width); canvas.height = Math.round(view.height);
      await page.render({ canvas, viewport: view }).promise;
      images.push(canvas.toDataURL("image/jpeg", 0.75).split(",")[1]);
    }
    const reply = await askAI("You read scanned book pages and reply with JSON only.", SCAN_PROMPT.replace("PAGES", pages.join(", ")), new AbortController().signal, images);
    if (reply === null) return null;
    const topics = topicsFromAi(reply, doc.numPages);
    if (topics.some(t => t.from)) {
      writeBook({ fileId: file.id, fileName: file.name, read: readBook(file.id)?.read ?? [], topics: topics.filter(t => t.from).map((t, i) => ({ id: t.ref ?? "T-ai-" + i, title: t.title, from: t.from!, to: t.to! })) });
    }
    return topics;
  } finally { doc.loadingTask.destroy(); }
}

/** The text of every page of a Library book (index 0 = page 1); scanned: it has no text layer, so titles cannot be searched in it. */
export async function bookPageTexts(file: { bytes: ArrayBuffer }) {
  const doc = await openPdf(file.bytes);
  try { const texts = await pageTexts(doc); return { texts, scanned: texts.every(x => !x.trim()) }; } finally { doc.loadingTask.destroy(); }
}
