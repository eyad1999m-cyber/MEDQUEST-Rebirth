// Scanned pages have no text, so the browser reads them: Tesseract (loaded only when a page needs it) runs on this device, free and offline.
// Words are kept in IndexedDB per book page so each page is read once.
import type { Worker } from "tesseract.js";

/** A word and its box, as shares of the page width and height. */
export type OcrWord = { t: string; x: number; y: number; w: number; h: number };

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
let chain: Promise<unknown> = Promise.resolve();
export function readPicture(make: () => Promise<HTMLCanvasElement>, alive: () => boolean): Promise<OcrWord[] | null> {
  const run = async () => {
    if (!alive()) return null;
    const canvas = await make(), w = await getWorker(), { data } = await w.recognize(canvas, {}, { blocks: true });
    const out: OcrWord[] = [];
    for (const b of data.blocks ?? []) for (const p of b.paragraphs) for (const l of p.lines) for (const x of l.words) {
      const t = x.text.trim();
      if (t && x.confidence > 30) out.push({ t, x: x.bbox.x0 / canvas.width, y: x.bbox.y0 / canvas.height, w: (x.bbox.x1 - x.bbox.x0) / canvas.width, h: (x.bbox.y1 - x.bbox.y0) / canvas.height });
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
