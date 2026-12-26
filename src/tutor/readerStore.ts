// Local-only persistence for the reader: PDFs and annotations in IndexedDB,
// small reading/layout state in localStorage. Nothing here leaves the browser.
import type { Annotation } from "./annotations";
import { readShelf } from "../library/shelf.ts";

export type StoredFile = { id: string; name: string; size: number; added: number; bytes: ArrayBuffer };
export type FileInfo = Omit<StoredFile, "bytes">;

const DB = "medquest-reader", VERSION = 1;
let opening: Promise<IDBDatabase> | null = null;
function db() {
  opening ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, VERSION);
    req.onupgradeneeded = () => {
      const d = req.result;
      if (!d.objectStoreNames.contains("files")) d.createObjectStore("files", { keyPath: "id" });
      if (!d.objectStoreNames.contains("annotations"))
        d.createObjectStore("annotations", { keyPath: "id" }).createIndex("fileId", "fileId");
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => { opening = null; reject(req.error); };
  });
  return opening;
}
function run<T>(store: string, mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T>) {
  return db().then(d => new Promise<T>((resolve, reject) => {
    const tx = d.transaction(store, mode), req = work(tx.objectStore(store));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = tx.onabort = () => reject(tx.error ?? req.error);
  }));
}

/** Same name, size and modification time means the same file, so reopening restores its state. */
export const fileId = (f: { name: string; size: number; lastModified: number }) => `${f.name}:${f.size}:${f.lastModified}`;

const MAX_PDF = 300 * 1024 ** 2;
/** A PDF says so in its first 1024 bytes, whatever its name or the type the browser reports. */
export async function checkPdf(file: Blob) {
  if (file.size > MAX_PDF) throw new Error("This file is over 300 MB.");
  if (!(await file.slice(0, 1024).text()).includes("%PDF-")) throw new Error("This file is not a PDF.");
}

/** The id a book already had here or in a restored backup (same name and size), so its highlights and lectures find it again; else a new one.
 *  A copy of the same file often carries another modification time. */
const knownId = (f: File) => { const own = fileId(f), all = Object.keys(readShelf(localStorage)); return all.includes(own) ? own : all.find(id => id.startsWith(`${f.name}:${f.size}:`)) ?? own; };
export async function saveFile(file: File) {
  await checkPdf(file);
  const record: StoredFile = { id: knownId(file), name: file.name, size: file.size, added: Date.now(), bytes: await file.arrayBuffer() };
  await run("files", "readwrite", s => s.put(record));
  await adopt(record.id).catch(() => {});
  return record;
}
/** Highlights that came from the account before their book was here take the id it has on this device. */
export async function adopt(id: string) {
  const short = id.replace(/^(.*:\d+):\d+$/, "$1");
  if (short !== id) for (const a of await listAnnotations(short)) await putAnnotation({ ...a, fileId: id });
}
export const putFile = (f: StoredFile) => run("files", "readwrite", s => s.put(f));
export const loadFile = (id: string) => run<StoredFile | undefined>("files", "readonly", s => s.get(id));
export async function listFiles(): Promise<FileInfo[]> {
  const all = await run<StoredFile[]>("files", "readonly", s => s.getAll());
  return all.map(({ bytes: _, ...info }) => info).sort((a, b) => b.added - a.added);
}
export async function deleteFile(id: string) {
  await run("files", "readwrite", s => s.delete(id));
  for (const a of await listAnnotations(id)) await deleteAnnotation(a.id);
  localStorage.removeItem(stateKey(id));
}

export const listAnnotations = (fileId: string) =>
  run<Annotation[]>("annotations", "readonly", s => s.index("fileId").getAll(fileId));
export const allAnnotations = () => run<Annotation[]>("annotations", "readonly", s => s.getAll());
export const putAnnotation = (a: Annotation) => run("annotations", "readwrite", s => s.put(a));
export const deleteAnnotation = (id: string) => run("annotations", "readwrite", s => s.delete(id));

export type ReadingState = { page: number; zoom: number; scroll: number };
const stateKey = (id: string) => "medquest.reader.state.v1." + id;
export function readState(id: string): ReadingState | null {
  try {
    const s = JSON.parse(localStorage.getItem(stateKey(id)) ?? "null");
    return s && Number.isInteger(s.page) && s.page > 0 && Number.isFinite(s.zoom) && Number.isFinite(s.scroll) ? s : null;
  } catch { return null; }
}
export function writeState(id: string, s: ReadingState) {
  try { localStorage.setItem(stateKey(id), JSON.stringify(s)); } catch { /* storage full or blocked: keep reading */ }
}

export type Layout = { side: "left" | "right"; width: number; open: boolean; chat?: boolean; lastFile?: string };
const layoutKey = "medquest.reader.layout.v1";
export function readLayout(): Layout {
  try {
    const l = JSON.parse(localStorage.getItem(layoutKey) ?? "null");
    if (l && (l.side === "left" || l.side === "right") && l.width >= 25 && l.width <= 75) return { open: true, ...l };
  } catch { /* fall through */ }
  return { side: "left", width: 50, open: true };
}
export function writeLayout(l: Layout) {
  try { localStorage.setItem(layoutKey, JSON.stringify(l)); } catch { /* ignore */ }
}
