// Topics of a book (from its PDF contents or added by hand) and which pages were read.
// Shared by the reader (Professor AI) and Focus Laboratory. Stored in this browser only.

/** index: the book page of the index (contents page) the topic was read from. */
export type BookTopic = { id: string; title: string; from: number; to: number; index?: number };
/** indexes: the book's index pages, each with a name the student can change (e.g. "Obstetrics"). */
export type Book = { fileId: string; fileName: string; topics: BookTopic[]; read: number[]; indexes?: BookIndex[] };
export type BookIndex = { page: number; name: string };

const prefix = "medquest.book.v1.";
/** Fired on window when a page counts as read: detail is { fileId, page }. */
export const PAGE_READ = "medquest:page-read";
/** A page counts as read after it stays open this long. */
export const READ_AFTER_MS = 30_000;

const page = (n: unknown): n is number => Number.isSafeInteger(n) && (n as number) > 0;
function valid(b: any): b is Book {
  return b && typeof b.fileId === "string" && typeof b.fileName === "string" && Array.isArray(b.read) && b.read.every(page) &&
    Array.isArray(b.topics) && b.topics.every((t: any) => t && typeof t.id === "string" && typeof t.title === "string" && page(t.from) && page(t.to) && t.to >= t.from && (t.index === undefined || page(t.index))) &&
    (b.indexes === undefined || (Array.isArray(b.indexes) && b.indexes.every((i: any) => i && page(i.page) && typeof i.name === "string")));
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

type Entry = { title: string; page: number; index?: number };
/** Turns contents entries (title + first page) into topics that run until the next entry starts,
 *  or until the next stop page (another index page), whichever comes first. */
export function topicsFromOutline(entries: Entry[], numPages: number, stops: number[] = []): BookTopic[] {
  const sorted = entries.filter(e => e.title.trim() && page(e.page) && e.page <= numPages).sort((a, b) => a.page - b.page);
  return sorted.map((e, i) => {
    const end = Math.min(sorted[i + 1]?.page ?? numPages + 1, ...stops.filter(s => s > e.page), numPages + 1) - 1;
    const t: BookTopic = { id: "T-outline-" + i, title: e.title.trim(), from: e.page, to: Math.max(e.page, end) };
    if (e.index) t.index = e.index;
    return t;
  });
}

/** Contents lines such as "Ectopic Pregnancy ........ 9" on a book's index page. */
export function indexEntries(text: string) {
  const out: { title: string; page: number }[] = [];
  for (const line of text.split("\n")) {
    const m = line.match(/^\s*(.*?\S)\s*(?:\.{2,}|…+)[.…\s]*(\d{1,4})\s*$/);
    if (m && /[A-Za-z\u0600-\u06FF]/.test(m[1])) out.push({ title: m[1].trim(), page: +m[2] });
  }
  return out;
}

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ");
/** Printed page numbers often differ from PDF pages: the shift under which most titles appear on their page. */
export function pageShift(entries: { title: string; page: number }[], texts: string[]) {
  let best = 0, score = 0;
  // An index page lists every title, so it never counts as a match.
  const body = texts.map(t => (indexEntries(t).length >= 3 ? "" : norm(t)));
  for (let i = 0; i <= 80; i++) {
    const k = i % 2 ? (i + 1) / 2 : -i / 2; // 0, 1, -1, 2, -2 … prefers the smallest shift
    const hits = entries.filter(e => (body[e.page + k - 1] ?? "").includes(norm(e.title).slice(0, 24))).length;
    if (hits > score) { score = hits; best = k; }
  }
  return best;
}

/** Topics read from an index page's text, moved onto PDF page numbers. */
export function topicsFromIndex(text: string, texts: string[]) {
  return topicsFromIndexes([texts.indexOf(text) + 1 || 0], texts, text);
}
/** Topics from every given index page (book page numbers), each topic tagged with its index page. */
export function topicsFromIndexes(pages: number[], texts: string[], only?: string) {
  const entries = pages.flatMap(p => {
    const found = indexEntries(only ?? texts[p - 1] ?? "");
    const shift = pageShift(found, texts);
    return found.map(e => ({ title: e.title, page: e.page + shift, index: p || undefined }));
  });
  return topicsFromOutline(entries, texts.length, pages.filter(page));
}
/** Book pages that look like an index (three or more "Title ..... 12" lines). */
export const findIndexPages = (texts: string[]) => texts.flatMap((t, i) => (indexEntries(t).length >= 3 ? [i + 1] : []));

/** The topic (lecture) a page belongs to. */
export const topicAt = (topics: BookTopic[], n: number) => topics.find(t => n >= t.from && n <= t.to);

/** One text line of a page: its font size and the centre of the line across the page (0 = left edge, 1 = right edge). */
export type PageLine = { text: string; size: number; center: number };
export const titleCase = (s: string) => s.toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase());
/** A chapter heading at the top of a page, like a centred "CARDIOLOGY" above the first question: one of the first
 *  three lines, short words only, centred, and clearly larger than the page's body text (a bit larger is enough in capitals). */
export function pageHeading(lines: PageLine[]): string | null {
  const body = lines.map(l => ({ ...l, text: l.text.replace(/\s+/g, " ").trim() })).filter(l => l.text && !/^\d+$/.test(l.text));
  if (body.length < 2) return null;
  const sizes = body.map(l => l.size).sort((a, b) => a - b), median = sizes[Math.floor((sizes.length - 1) / 2)];
  for (const l of body.slice(0, 3)) {
    const caps = /[A-Z]/.test(l.text) && l.text === l.text.toUpperCase();
    if (/^[A-Za-z][A-Za-z0-9 &/,'()-]{2,59}$/.test(l.text) && !/^([a-e]|\d+)[.)]\s/i.test(l.text) && Math.abs(l.center - 0.5) < 0.12
      && l.size >= median * (caps ? 1.1 : 1.3)) return caps ? titleCase(l.text) : l.text;
  }
  return null;
}
/** Topics from the heading found on each page (index 0 = page 1); a heading repeated on the next pages stays one topic.
 *  A heading on most pages is a running header, not chapters, so that gives none. */
export function topicsFromHeadings(headings: (string | null)[], numPages: number): BookTopic[] {
  const entries: Entry[] = [];
  headings.forEach((h, i) => { if (h && h.toLowerCase() !== entries[entries.length - 1]?.title.toLowerCase()) entries.push({ title: h, page: i + 1 }); });
  if (entries.length > Math.max(4, numPages * 0.6)) return [];
  return topicsFromOutline(entries, numPages).map((t, i) => ({ ...t, id: "T-heading-" + i }));
}
