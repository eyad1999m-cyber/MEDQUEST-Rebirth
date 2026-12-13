// PDF.js is loaded on demand so the rest of the app does not pay for it.
import type { PDFDocumentProxy } from "pdfjs-dist";
import { importWithRetry } from "../lazyRetry";
import { findIndexPages, readBook, topicsFromIndexes, topicsFromOutline, writeBook, type Book } from "../bookTopics";

let lib: Promise<typeof import("pdfjs-dist")> | null = null;
export function pdfjs() {
  lib ??= Promise.all([
    importWithRetry(() => import("pdfjs-dist/legacy/build/pdf.mjs") as Promise<typeof import("pdfjs-dist")>),
    importWithRetry(() => import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url")),
  ]).then(
    ([m, worker]) => {
      m.GlobalWorkerOptions.workerSrc = worker.default;
      return m;
    },
    (error) => {
      lib = null; // let the next open try the download again
      throw error;
    },
  );
  return lib;
}

export async function openPdf(bytes: ArrayBuffer) {
  const { getDocument } = await pdfjs();
  // PDF.js transfers the buffer to its worker, so keep the caller's copy intact.
  return getDocument({ data: bytes.slice(0) }).promise;
}

const textCache = new WeakMap<PDFDocumentProxy, Promise<string[]>>();
/** Plain text of every page (index 0 = page 1), joined the same way the text layer is. */
export function pageTexts(doc: PDFDocumentProxy) {
  let texts = textCache.get(doc);
  if (!texts) {
    texts = Promise.all(Array.from({ length: doc.numPages }, async (_, i) => {
      const content = await (await doc.getPage(i + 1)).getTextContent();
      return content.items.map(item => ("str" in item ? item.str + (item.hasEOL ? "\n" : "") : "")).join("");
    }));
    textCache.set(doc, texts);
  }
  return texts;
}

/** First page of each entry in the PDF's own contents (bookmarks), when it has them. */
export async function outlineEntries(doc: PDFDocumentProxy) {
  const items = await doc.getOutline().catch(() => null);
  if (!items?.length) return [];
  // A single top entry is usually the book title: use its chapters.
  const list = items.length === 1 && items[0].items?.length ? items[0].items : items;
  const out: { title: string; page: number }[] = [];
  for (const it of list) {
    try {
      const dest = typeof it.dest === "string" ? await doc.getDestination(it.dest) : it.dest;
      const ref = dest?.[0];
      if (ref == null) continue;
      const index = typeof ref === "number" ? ref : await doc.getPageIndex(ref);
      out.push({ title: it.title, page: index + 1 });
    } catch { /* skip an entry that points nowhere */ }
  }
  return out;
}

/** Topics of a book that was not opened in the reader yet (e.g. added in the Library or Study Plan),
 *  by the reader's rules: the PDF's own contents, else its index pages. Keeps topics it already has. */
export async function scanBook(id: string, name: string, bytes: ArrayBuffer): Promise<Book> {
  const have = readBook(id);
  if (have?.topics.length) return have;
  const doc = await openPdf(bytes);
  try {
    const book: Book = { fileId: id, fileName: name, read: have?.read ?? [], topics: [] };
    const entries = await outlineEntries(doc);
    if (entries.length) book.topics = topicsFromOutline(entries, doc.numPages);
    else {
      const texts = await pageTexts(doc), found = findIndexPages(texts);
      if (found.length) Object.assign(book, { indexes: found.map((p, n) => ({ page: p, name: `Index ${n + 1}` })), topics: topicsFromIndexes(found, texts) });
    }
    writeBook(book);
    return book;
  } finally { doc.loadingTask.destroy(); }
}
