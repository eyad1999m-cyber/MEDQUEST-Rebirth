// PDF.js is loaded on demand so the rest of the app does not pay for it.
import type { PDFDocumentProxy } from "pdfjs-dist";
import { importWithRetry } from "../lazyRetry";

let lib: Promise<typeof import("pdfjs-dist")> | null = null;
export function pdfjs() {
  lib ??= Promise.all([
    importWithRetry(() => import("pdfjs-dist")),
    importWithRetry(() => import("pdfjs-dist/build/pdf.worker.min.mjs?url")),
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
