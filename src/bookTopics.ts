// Topics of a book (from its PDF contents or added by hand) and which pages were read.
// Shared by the reader (Professor AI) and Focus Laboratory. Stored in this browser only.

/** index: the book page of the index (contents page) the topic was read from. */
/** chapter: the heading of the contents it sits under (e.g. "3. BLEEDING IN EARLY PREGNANCY"). */
export type BookTopic = { id: string; title: string; from: number; to: number; index?: number; chapter?: string };
/** indexes: the book's index pages, each with a name the student can change (e.g. "Obstetrics"). */
export type Book = { fileId: string; fileName: string; topics: BookTopic[]; read: number[]; indexes?: BookIndex[] };
/** An index of the book: its first page, its name, and (when the student chose them) exactly which pages it covers. */
export type BookIndex = { page: number; name: string; pages?: number[] };

const prefix = "medquest.book.v1.";
/** Fired on window when a page counts as read: detail is { fileId, page }. */
export const PAGE_READ = "medquest:page-read";
/** A page counts as read after it stays open this long. */
export const READ_AFTER_MS = 30_000;

const page = (n: unknown): n is number => Number.isSafeInteger(n) && (n as number) > 0;
function valid(b: any): b is Book {
  return b && typeof b.fileId === "string" && typeof b.fileName === "string" && Array.isArray(b.read) && b.read.every(page) &&
    Array.isArray(b.topics) && b.topics.every((t: any) => t && typeof t.id === "string" && typeof t.title === "string" && page(t.from) && page(t.to) && t.to >= t.from && (t.index === undefined || page(t.index)) && (t.chapter === undefined || typeof t.chapter === "string")) &&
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
    const b = key?.startsWith(prefix) && key !== prefix + "sample:cardiac-cycle" /* the removed sample lecture */ ? readBook(key.slice(prefix.length), storage) : null;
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
  try { storage.setItem(seenKey + fileId, JSON.stringify({ ...readPageSeen(fileId, storage), [n]: Date.now() })); } catch { /* storage full or blocked */ }
  window.dispatchEvent(new CustomEvent(PAGE_READ, { detail: { fileId, page: n } }));
}
const seenKey = "medquest.pageseen.v1.";
/** When each page was last read (ms), so the Study Plan can tell which lectures were not opened for long. */
export function readPageSeen(fileId: string, storage: Pick<Storage, "getItem"> = localStorage): Record<number, number> {
  try { const o = JSON.parse(storage.getItem(seenKey + fileId) ?? "{}"); return o && typeof o === "object" ? o : {}; } catch { return {}; }
}

/** Where to open a lecture: the page of it read last, else its first page. */
export function lessonPage(ranges: [number, number][], seen: Record<number, number>) {
  const last = Object.keys(seen).map(Number).filter(n => ranges.some(([a, b]) => n >= a && n <= b)).sort((a, b) => seen[b] - seen[a])[0];
  return last ?? ranges[0]?.[0];
}

const timeKey = "medquest.pagetime.v1.";
/** Seconds the student kept each page open in the reader (separate from the read marks): { page: seconds }. */
export function readPageTimes(fileId: string, storage: Pick<Storage, "getItem"> = localStorage): Record<number, number> {
  try { const o = JSON.parse(storage.getItem(timeKey + fileId) ?? "{}"); return o && typeof o === "object" ? o : {}; } catch { return {}; }
}
/** Adds a visit to a page. A visit counts at most 30 minutes (a page left open and forgotten is not study time); under 3 seconds is a skim. */
export function addPageTime(fileId: string, n: number, seconds: number, storage: Storage = localStorage) {
  if (!page(n) || !(seconds >= 3)) return;
  const t = readPageTimes(fileId, storage);
  t[n] = Math.round((t[n] ?? 0) + Math.min(1800, seconds));
  try { storage.setItem(timeKey + fileId, JSON.stringify(t)); } catch { /* storage full or blocked */ }
}

export const topicId = () => "T-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

type Entry = { title: string; page: number; index?: number; chapter?: string };
/** Turns contents entries (title + first page) into topics that run until the next entry starts,
 *  or until the next stop page (another index page), whichever comes first. */
export function topicsFromOutline(entries: Entry[], numPages: number, stops: number[] = []): BookTopic[] {
  const sorted = entries.filter(e => e.title.trim() && page(e.page) && e.page <= numPages).sort((a, b) => a.page - b.page);
  return sorted.map((e, i) => {
    const end = Math.min(sorted[i + 1]?.page ?? numPages + 1, ...stops.filter(s => s > e.page), numPages + 1) - 1;
    const t: BookTopic = { id: "T-outline-" + i, title: e.title.trim(), from: e.page, to: Math.max(e.page, end) };
    if (e.index) t.index = e.index;
    if (e.chapter) t.chapter = e.chapter;
    return t;
  });
}

/** Contents lines such as "Ectopic Pregnancy ........ 9" on a book's index page. */
export function indexEntries(text: string) {
  const out: { title: string; page: number }[] = [];
  let before = ""; // the line above, for a long heading that wraps: "2. DIAGNOSIS OF PREGNANCY, ... PRENATAL" / "DIAGNOSIS .... 10"
  for (const line of text.split("\n")) {
    const m = line.match(/^\s*(.*?\S)\s*(?:\.{2,}|…+)[.…\s]*(\d{1,4})\s*$/);
    // An all-caps numbered heading can lose its dots: "4. FEMALE SEXUAL DYSFUNCTION55".
    const bare = m ? null : line.match(/^\s*(\d+\s*[.\-)]\s*[A-Z][A-Z ,&/'()-]*[A-Z)])\s*(\d{1,3})\s*$/);
    if (bare) { out.push({ title: bare[1].trim(), page: +bare[2] }); before = ""; continue; }
    if (m && /[A-Za-z\u0600-\u06FF]/.test(m[1])) out.push({ title: (/^\d+\s*[.\-)]\s*[A-Z]/.test(before) && before === before.toUpperCase() && m[1] === m[1].toUpperCase() && !/^\d+\s*[.\-)]/.test(m[1]) ? before + " " : "") + m[1].trim(), page: +m[2] });
    before = m ? "" : line.trim();
  }
  // scanned text: strip a misread bullet or quote in front of a title ("e ..... Abortion", "\"3. BLEEDING")
  for (const e of out) e.title = e.title.replace(/^(?:[a-z]\s*(?:\.{2,}|…)\s*|[^\p{L}\p{N}]+)/u, "").trim() || e.title;
  return out;
}

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ");
/** Printed page numbers often differ from PDF pages: the shift under which most titles appear on their page. */
export function pageShift(entries: { title: string; page: number }[], texts: string[], fallback = 0) {
  let best = 0, score = 0;
  // An index page lists every title, so it never counts as a match.
  const body = texts.map(t => (indexEntries(t).length >= 3 ? "" : norm(t)));
  // Contents pages number their chapters ("1. Heart failure"); the chapter's own page often does not.
  const keys = entries.map(e => norm(e.title.replace(/^\s*\d+\s*[.\-)]\s*/, "")).slice(0, 24));
  // A book can hold several parts that each restart their page numbers, so the shift may be large.
  for (let i = 0; i <= 2 * texts.length; i++) {
    const k = i % 2 ? (i + 1) / 2 : -i / 2; // 0, 1, -1, 2, -2 … prefers the smallest shift
    const hits = entries.reduce((n, e, j) => n + ((body[e.page + k - 1] ?? "").includes(keys[j]) ? 1 : 0), 0);
    if (hits > score) { score = hits; best = k; }
  }
  return score >= Math.max(3, entries.length / 4) ? best : fallback; // too few titles found in the body to trust the match
}

/** Topics read from an index page's text, moved onto PDF page numbers. */
export function topicsFromIndex(text: string, texts: string[]) {
  return topicsFromIndexes([texts.indexOf(text) + 1 || 0], texts, text);
}
/** Topics from every given index page (book page numbers), each topic tagged with its index page. */
export function topicsFromIndexes(pages: number[], texts: string[], only?: string) {
  // Neighbouring index pages belong to one part of the book and share one page shift.
  const groups = indexGroups(pages);
  const entries = groups.flatMap(g => {
    const rows = g.flatMap(p => indexEntries(only ?? texts[p - 1] ?? "").map(e => ({ ...e, index: only ? p || undefined : g[0] })));
    // Chapters often print no titles in the body, so fall back to: the first listed page is the page right after the index.
    const shift = pageShift(rows, texts, g.at(-1)! + 1 - Math.min(...rows.map(r => r.page), Infinity));
    // "3. BLEEDING IN EARLY PREGNANCY" followed by its lectures is a chapter heading: the lectures sit under it.
    const heading = (t: string) => /^\d+\s*[.\-)]\s/.test(t);
    let chapter: string | undefined;
    return rows.flatMap((e, i) => {
      const parent = heading(e.title) && rows[i + 1] && !heading(rows[i + 1].title);
      if (parent) { chapter = e.title; return []; }
      if (heading(e.title)) chapter = undefined;
      return [{ title: e.title, page: e.page + shift, index: e.index, chapter }];
    });
  });
  return topicsFromOutline(entries, texts.length, pages.filter(page));
}
/** Groups of neighbouring index pages: one group per part of the book. */
export const indexGroups = (pages: number[]) => [...pages].sort((a, b) => a - b).reduce<number[][]>((g, p) => (g.at(-1) && p - g.at(-1)!.at(-1)! <= 3 ? g.at(-1)!.push(p) : g.push([p]), g), []); // pages within 3 of each other are one index
const parts: [string, RegExp][] = [["Obstetrics", /obstetric|توليد/i], ["Gynecology", /gyn[ae]colog|نساء|نسا\b/i]];
/** A name for the index starting at this page: a part title written on it or on the page before ("Obstetrics"), else the words its titles use. */
export function indexName(texts: string[], first: number, fallback: string) {
  const heads = [first - 1, first].map(p => (texts[p - 1] ?? "").split("\n").filter(l => l.trim() && l.trim().length < 60 && !/(\.{2,}|…)/.test(l)).join("\n"));
  for (const h of heads.reverse()) for (const [n, re] of parts) if (re.test(h)) return n;
  const titles = indexEntries(texts[first - 1] ?? "").map(e => e.title).join(" ");
  const ob = (titles.match(/pregnan|labou?r|fetal|fetus|placent|abortion|puerper|delivery|obstetric/gi) ?? []).length;
  const gy = (titles.match(/menstru|menopaus|infertil|contracep|ovar|cervi|uter|vagin|gyn[ae]colog|amenorrh|endometri|pelvic/gi) ?? []).length;
  return ob > gy ? "Obstetrics" : gy > ob ? "Gynecology" : fallback;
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
