// Which saved PDFs are in the Library, as what kind and under which subject.
// The files themselves stay in the reader's IndexedDB (src/tutor/readerStore.ts).
export type Shelf = "study" | "questions";
export type Entry = { subject: string; shelf: Shelf };
const KEY = "medquest.library.v1";
/** Opens a saved file in Professor AI's reader. */
export const OPEN_BOOK = "medquest:open-book";
/** OPEN_BOOK detail: a file id, or a file id with the page to open it at. */
export type OpenBook = string | { id: string; page?: number };
export const bookRequest = (d: OpenBook) => (typeof d === "string" ? { id: d, page: undefined } : d);
/** Opens a saved file in Professor AI's reader, at a page if given. */
export function openBook(id: string, page?: number) {
  window.dispatchEvent(new CustomEvent<OpenBook>(OPEN_BOOK, { detail: page ? { id, page } : id }));
  location.hash = "#professor-ai";
}

export function readShelf(storage: Storage): Record<string, Entry> {
  try {
    const raw = JSON.parse(storage.getItem(KEY) ?? "{}");
    const out: Record<string, Entry> = {};
    for (const [id, e] of Object.entries(raw ?? {}) as [string, Entry][])
      if (e && typeof e.subject === "string" && e.subject.trim() && (e.shelf === "study" || e.shelf === "questions"))
        out[id] = { subject: e.subject.trim(), shelf: e.shelf };
    return out;
  } catch { return {}; }
}
export function shelve(storage: Storage, ids: string[], entry: Entry) {
  const all = readShelf(storage), subject = entry.subject.trim().slice(0, 60);
  if (!subject) return false;
  for (const id of ids) all[id] = { subject, shelf: entry.shelf };
  storage.setItem(KEY, JSON.stringify(all));
  return true;
}
export function unshelve(storage: Storage, id: string) {
  const all = readShelf(storage);
  delete all[id];
  storage.setItem(KEY, JSON.stringify(all));
}
/** Books of one shelf grouped by subject (case-insensitive), subjects in A–Z order. */
export function bySubject<T extends { id: string }>(files: T[], shelf: Record<string, Entry>, kind: Shelf) {
  const groups = new Map<string, { subject: string; files: T[] }>();
  for (const f of files) {
    const e = shelf[f.id];
    if (e?.shelf !== kind) continue;
    const key = e.subject.toLowerCase();
    if (!groups.has(key)) groups.set(key, { subject: e.subject, files: [] });
    groups.get(key)!.files.push(f);
  }
  return [...groups.values()].sort((a, b) => a.subject.localeCompare(b.subject));
}
