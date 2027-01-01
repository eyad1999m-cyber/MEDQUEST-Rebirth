// Scanned pages have no text, so the browser reads them: Tesseract (loaded only when a page needs it) runs on this device, free and offline.
// Words are kept in IndexedDB per book page so each page is read once.
import type { Worker } from "tesseract.js";
import { indexEntries } from "../bookTopics";
import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";

/** A word and its box, as shares of the page width and height. */
export type OcrWord = { t: string; x: number; y: number; w: number; h: number; l?: number; d?: 1 /* dot leaders followed */ };

let worker: Promise<Worker> | null = null;
function getWorker() {
  worker ??= (async () => {
    const [{ createWorker }, wk, core] = await Promise.all([
      import("tesseract.js"),
      import("tesseract.js/dist/worker.min.js?url"),
      import("tesseract.js-core/tesseract-core-simd-lstm.wasm.js?url"),
    ]);
    return createWorker("eng", 1, { workerPath: wk.default, corePath: core.default, langPath: import.meta.env.BASE_URL + "ocr", gzip: true });
  })().catch(e => { worker = null; throw e; });
  return worker;
}

/** Reads one page. `make` draws the page picture and runs only when its turn comes and `alive()` is still true (null: the student scrolled away). */
/** Loads the reading engine before it is needed, so the first translated box does not wait for it. */
export const warmOcr = () => void getWorker().catch(() => {});
let chain: Promise<unknown> = Promise.resolve();
/** The text found in a picture of an area of a page (English only). */
export async function ocrCanvas(c: HTMLCanvasElement) { const w = await getWorker(); return (await w.recognize(c)).data.text.replace(/[ \t]+/g, " ").trim(); }
export function readPicture(make: () => Promise<HTMLCanvasElement>, alive: () => boolean, minConfidence = 30): Promise<OcrWord[] | null> {
  const run = async () => {
    if (!alive()) return null;
    const canvas = await make(), w = await getWorker(), { data } = await w.recognize(canvas, {}, { blocks: true });
    const out: OcrWord[] = [];
    let line = 0;
    for (const b of data.blocks ?? []) for (const p of b.paragraphs) for (const l of p.lines) {
      line++;
      for (const x of l.words) {
        // Dot leaders are read as noise glued to the word before them ("pregnancy....ccc"): keep the word, drop the noise.
        const raw = x.text.trim(), t = raw.split(/[.…·]{3,}/)[0].trim(), cut = t !== raw;
        // Pictures and decorations are read as stray "words": keep only real words (letters or digits, sure enough, and not taller than text can be).
        const tall = (x.bbox.y1 - x.bbox.y0) / canvas.height > 0.06;
        if (t && /[\p{L}\p{N}]/u.test(t) && !tall && (cut || (x.confidence > minConfidence && (x.confidence >= 60 || (x.confidence > 35 && t.length >= 4))))) {
          const keep = cut ? t.length / raw.length : 1; // the box of a word with leaders glued on runs far past the word
          out.push({ t, x: x.bbox.x0 / canvas.width, y: x.bbox.y0 / canvas.height, w: ((x.bbox.x1 - x.bbox.x0) * keep) / canvas.width, h: (x.bbox.y1 - x.bbox.y0) / canvas.height, l: line, ...(cut ? { d: 1 as const } : {}) });
        }
      }
    }
    return out;
  };
  const r = chain.then(run, run);
  chain = r.catch(() => undefined);
  return r;
}

const db = () => new Promise<IDBDatabase>((res, rej) => {
  const o = indexedDB.open("medquest-ocr", 1);
  o.onupgradeneeded = () => o.result.createObjectStore("pages");
  o.onsuccess = () => res(o.result);
  o.onerror = () => rej(o.error);
});
const ask = async <T,>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>) => {
  const d = await db();
  return new Promise<T>((res, rej) => { const r = f(d.transaction("pages", mode).objectStore("pages")); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
};
export const cachedWords = (file: string, n: number) => ask<OcrWord[] | undefined>("readonly", s => s.get(file + ":" + n)).catch(() => undefined);
export const cacheWords = (file: string, n: number, words: OcrWord[]) => ask("readwrite", s => s.put(words, file + ":" + n)).catch(() => undefined);
export const dropWords = (file: string) => db().then(d => new Promise<void>(res => {
  const s = d.transaction("pages", "readwrite").objectStore("pages"), r = s.openKeyCursor(IDBKeyRange.bound(file + ":", file + ":\uffff"));
  r.onsuccess = () => { const c = r.result; if (c) { s.delete(c.primaryKey); c.continue(); } else res(); };
  r.onerror = () => res();
})).catch(() => undefined);

/** A page drawn large enough for reading (about 1800 px wide), apart from the one on screen. */
export async function pictureOf(page: PDFPageProxy, width = 1800, boost = false) {
  const vp = page.getViewport({ scale: width / page.getViewport({ scale: 1 }).width }), c = document.createElement("canvas");
  c.width = Math.floor(vp.width); c.height = Math.floor(vp.height);
  await page.render({ canvas: c, viewport: vp }).promise;
  if (!boost) return c;
  // a photographed page: grey and stronger contrast reads better
  const d = document.createElement("canvas"); d.width = c.width; d.height = c.height;
  const g = d.getContext("2d")!; g.filter = "grayscale(1) contrast(1.7) brightness(1.05)"; g.drawImage(c, 0, 0);
  return d;
}

/** Plain text of a page's words, one line per row; a wide gap inside a line becomes dot leaders ("Title ..... 12"), so contents pages read like real ones. */
export function ocrText(words: OcrWord[]) {
  const lines = new Map<number, OcrWord[]>();
  for (const w of words) lines.set(w.l ?? Math.round(w.y * 200), [...(lines.get(w.l ?? Math.round(w.y * 200)) ?? []), w]);
  return [...lines.values()].map(l => l.sort((a, b) => a.x - b.x).map((w, i) => {
    const gap = i ? w.x - (l[i - 1].x + l[i - 1].w) : 0;
    return ((gap > 1.5 * w.h || l[i - 1]?.d) && !(i === 1 && /^([\d.\-•·«+*]+|[^\p{L}\d]|[a-z])$/u.test(l[0].t)) ? " ..... " : i ? " " : "") + w.t; // a gap after a chapter number or bullet is no leader
  }).join("")).join("\n");
}

/** A page is still a picture when all its text is a stamp: scanner apps print a line such as "Scanned with CamScanner", and some add a page number. */
export const onlyPicture = (text: string) => text.trim().length < 40;

/** Reads the first pages of a book that has no text, so its contents can be found. Already-read pages come from the cache. */
export async function readFront(doc: PDFDocumentProxy, fileId: string, texts: string[], count = 24) {
  const out = [...texts];
  let seen = false; // contents pages are in a row: stop at the first page after them
  for (let i = 0; i < Math.min(count, out.length); i++) {
    if (seen && indexEntries(out[i - 1]).length < 3) break;
    if (!onlyPicture(out[i])) continue;
    let words = await cachedWords(fileId, i + 1);
    if (!words) {
      words = (await readPicture(async () => pictureOf(await doc.getPage(i + 1)), () => true)) ?? undefined;
      if (words?.length) cacheWords(fileId, i + 1, words);
    }
    if (words) out[i] = ocrText(words);
    if (indexEntries(out[i]).length >= 3) seen = true;
  }
  return out;
}
/** Reads the few pages after an index page that have no text yet (a contents list often runs on to the next page). */
export async function readAhead(doc: PDFDocumentProxy, fileId: string, texts: string[], from: number, count = 3, careful = false) {
  const out = [...texts];
  for (let i = from; i < Math.min(from + count, out.length); i++) {
    if (!onlyPicture(out[i]) && !careful) continue;
    // careful (pages the student chose): read again, larger and with more contrast, ignoring an earlier quick reading
    let words = careful ? undefined : await cachedWords(fileId, i + 1);
    if (!words) {
      words = (await readPicture(async () => pictureOf(await doc.getPage(i + 1), careful ? 2600 : 1800, careful), () => true)) ?? undefined;
      if (words?.length) cacheWords(fileId, i + 1, words);
    }
    if (words) out[i] = ocrText(words);
  }
  return out;
}
/** True when the first pages carry no text at all: a scanned book. */
export const looksScanned = (texts: string[]) => texts.length > 0 && texts.slice(0, 8).filter(onlyPicture).length >= Math.min(6, texts.length);

export { cleanWords, columnOrder } from "./ocrWords";
