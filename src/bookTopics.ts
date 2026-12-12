// Topics of a book (from its PDF contents or added by hand) and which pages were read.
// Shared by the reader (Professor AI) and Focus Laboratory. Stored in this browser only.

export type BookTopic = { id: string; title: string; from: number; to: number };
export type Book = { fileId: string; fileName: string; topics: BookTopic[]; read: number[] };

const prefix = "medquest.book.v1.";
/** Fired on window when a page counts as read: detail is { fileId, page }. */
export const PAGE_READ = "medquest:page-read";
/** A page counts as read after it stays open this long. */
export const READ_AFTER_MS = 30_000;

const page = (n: unknown): n is number => Number.isSafeInteger(n) && (n as number) > 0;
function valid(b: any): b is Book {
  return b && typeof b.fileId === "string" && typeof b.fileName === "string" && Array.isArray(b.read) && b.read.every(page) &&
    Array.isArray(b.topics) && b.topics.every((t: any) => t && typeof t.id === "string" && typeof t.title === "string" && page(t.from) && page(t.to) && t.to >= t.from);
}
export function readBook(fileId: string, storage: Pick<Storage, "getItem"> = localStorage): Book | null {
  try {
    const b = JSON.parse(storage.getItem(prefix + fileId) ?? "null");
    return valid(b) && b.fileId === fileId ? b : null;
  } catch { return null; }
}
export function writeBook(book: Book, storage: Pick<Storage, "setItem"> = localStorage) {
  try { storage.setItem(prefix + book.fileId, JSON.stringify(book)); } catch { /* storage full or blocked */ }
}
export function listBooks(storage: Storage = localStorage): Book[] {
  const books: Book[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    const b = key?.startsWith(prefix) ? readBook(key.slice(prefix.length), storage) : null;
    if (b) books.push(b);
  }
  return books.sort((a, b) => a.fileName.localeCompare(b.fileName));
}

export const topicPages = (t: BookTopic) => t.to - t.from + 1;
export const pagesRead = (t: BookTopic, read: number[]) => read.filter(p => p >= t.from && p <= t.to).length;

/** Records a read page and tells Focus Laboratory about it. */
export function markRead(fileId: string, fileName: string, n: number, storage: Storage = localStorage) {
  const book = readBook(fileId, storage) ?? { fileId, fileName, topics: [], read: [] };
  if (!book.read.includes(n)) writeBook({ ...book, fileName, read: [...book.read, n].sort((a, b) => a - b) }, storage);
  window.dispatchEvent(new CustomEvent(PAGE_READ, { detail: { fileId, page: n } }));
}

export const topicId = () => "T-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/** Turns contents entries (title + first page) into topics that run until the next entry starts. */
export function topicsFromOutline(entries: { title: string; page: number }[], numPages: number): BookTopic[] {
  const sorted = entries.filter(e => e.title.trim() && page(e.page) && e.page <= numPages).sort((a, b) => a.page - b.page);
  return sorted.map((e, i) => ({
    id: "T-outline-" + i,
    title: e.title.trim(),
    from: e.page,
    to: Math.max(e.page, (sorted[i + 1]?.page ?? numPages + 1) - 1),
  }));
}
