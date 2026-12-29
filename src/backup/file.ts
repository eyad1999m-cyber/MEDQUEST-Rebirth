// The backup file: a first line, the size of the JSON part, the JSON, then the raw bytes of books, pictures and recordings one after another.
// Bytes stay outside the JSON so a library of large books is never held in memory at once. Pure, so it runs in node tests.
type Store = Pick<Storage, "length" | "key" | "getItem" | "setItem">;
/** Where a book's or picture's bytes sit after the JSON part. */
export type Span = { at: number; size: number };
export type Record_ = { id: string } & { [key: string]: unknown };
export type BookRow = { id: string; name: string; size: number; added: number; bytes?: Span };
export type Contents = { made: number; keys: Record<string, unknown>; notes: Record_[]; images: Record_[]; clips: Record_[]; books: BookRow[] };

// Study data only. Coins, XP, items and game records are left out on purpose: a file must not be a way to copy them.
// Small and hand-made things first, so they are the ones that fit when the browser is nearly full.
const exact = ["flashcards.decks.v1", "topicmarks.v1", "topiclinks.v1", "planner.v1", "reader.colours.v1", "library.v1", "flashcards.v1", "practice.v1", "revenge.v1"].map(k => "medquest." + k);
const perBook = ["book.v1.", "reader.state.v1.", "pagetime.v1.", "pageseen.v1."].map(k => "medquest." + k);
const last = ["medquest.qbank.v5"]; // large, and can be read again from the question book
const order = (k: string) => (exact.includes(k) ? exact.indexOf(k) + (k === "medquest.flashcards.v1" || k === "medquest.practice.v1" || k === "medquest.revenge.v1" ? 100 : 0) : perBook.some(p => k.startsWith(p)) ? 50 : last.includes(k) ? 200 : -1);
export const isStudyKey = (k: string) => order(k) >= 0;

export function readKeys(storage: Store) {
  const out: Record<string, unknown> = {};
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i)!;
    if (isStudyKey(k)) try { out[k] = JSON.parse(storage.getItem(k)!); } catch { /* damaged entry: leave it out */ }
  }
  return out;
}

const plain = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
const idOf = (x: unknown) => (plain(x) && typeof x.id === "string" ? x.id : JSON.stringify(x));
/** Adds what the device does not have. Where both have something, the device's copy stays. */
export function merge(mine: unknown, saved: unknown): unknown {
  if (mine === undefined || mine === null) return saved;
  if (Array.isArray(mine) && Array.isArray(saved)) { const have = new Set(mine.map(idOf)); return [...mine, ...saved.filter(x => !have.has(idOf(x)))]; }
  if (!plain(mine) || !plain(saved)) return mine;
  const both = { ...saved, ...mine };
  // A book: pages read add up, and its lectures come back when the device has none for it.
  if (Array.isArray(mine.read) && Array.isArray(saved.read)) {
    both.read = [...new Set([...mine.read, ...saved.read])].sort((a, b) => a - b);
    if (Array.isArray(mine.topics) && !mine.topics.length) both.topics = saved.topics;
  }
  return both;
}
/** Merges the saved entries into this browser. Returns how many did not fit. */
export function writeKeys(storage: Store, keys: Record<string, unknown>) {
  let left = 0;
  for (const k of Object.keys(keys).filter(isStudyKey).sort((a, b) => order(a) - order(b))) {
    let mine: unknown;
    try { mine = JSON.parse(storage.getItem(k) ?? "null"); } catch { mine = null; }
    try { storage.setItem(k, JSON.stringify(merge(mine, keys[k]))); } catch { left++; }
  }
  return left;
}

/** A book added again on another device can have another id (its file date differs). Points the backup at the device's copy of the same book. */
export function pointAt(c: Contents, here: { id: string; name: string; size: number }[]): Contents {
  let json = JSON.stringify(c);
  const inner = (s: string) => JSON.stringify(s).slice(1, -1);
  // shortcut: edits made in Practice to a question book's own questions carry a hash of the old id and stay unlinked; rebuild the hashes if students miss them.
  for (const b of c.books) {
    const twin = !here.some(f => f.id === b.id) && here.find(f => f.name === b.name && f.size === b.size);
    if (twin) json = json.replaceAll(inner(b.id), inner(twin.id));
  }
  return JSON.parse(json);
}

const MAGIC = "MEDQUEST-BACKUP-1\n", HEAD = MAGIC.length + 13; // 12 digits and a line break
export function pack(c: Contents, parts: Blob[]) {
  const json = new Blob([JSON.stringify(c)]);
  return new Blob([MAGIC, String(json.size).padStart(12, "0") + "\n", json, ...parts], { type: "application/octet-stream" });
}
/** Reads a backup; `bytes` gives a span's part of the file without loading the rest. Throws on anything that is not a whole backup. */
export async function unpack(file: Blob): Promise<{ contents: Contents; bytes: (s: unknown, type?: string) => Blob | null }> {
  const head = await file.slice(0, HEAD).text(), size = Number(head.slice(MAGIC.length));
  if (!head.startsWith(MAGIC) || !Number.isSafeInteger(size) || size <= 0) throw new Error("This is not a MEDQUEST backup file.");
  const start = HEAD + size;
  let raw: unknown;
  try { raw = JSON.parse(await file.slice(HEAD, start).text()); } catch { raw = null; }
  if (!plain(raw) || !plain(raw.keys)) throw new Error("This backup file is damaged or not complete.");
  const rows = (x: unknown) => (Array.isArray(x) ? x.filter((r): r is Record_ => plain(r) && typeof r.id === "string" && !!r.id) : []);
  const contents: Contents = {
    made: Number(raw.made) || 0, keys: raw.keys, notes: rows(raw.notes), images: rows(raw.images), clips: rows(raw.clips),
    books: rows(raw.books).filter(b => typeof b.name === "string" && Number.isSafeInteger(b.size)) as unknown as BookRow[],
  };
  const inside = (s: unknown): s is Span => plain(s) && Number.isSafeInteger(s.at) && Number.isSafeInteger(s.size) && (s.at as number) >= 0 && (s.size as number) > 0 && start + (s.at as number) + (s.size as number) <= file.size;
  const spans = [...contents.books.map(b => b.bytes), ...contents.images.map(i => i.image), ...contents.clips.map(c => c.bytes)].filter(s => s !== undefined);
  if (!spans.every(inside)) throw new Error("This backup file is damaged or not complete.");
  return { contents, bytes: (s, type) => (inside(s) ? file.slice(start + s.at, start + s.at + s.size, type) : null) };
}
