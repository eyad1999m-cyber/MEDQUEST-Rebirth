// My Studies: lecture progress from book topics and read pages, and the student's own marks.
// Pure, so it runs in node tests.
import type { Book, BookTopic } from "../bookTopics"; // types only: node tests import this file directly

export type Status = "new" | "started" | "done";
/** How well the student says they know a lecture, and when they said it. */
export type Rate = "got" | "half" | "hard";
export const rates: Rate[] = ["got", "half", "hard"];
/** Marks the student sets by hand: when a lecture was confirmed studied and mastered, and its rating. */
export type Mark = { studied?: number; mastered?: number; rate?: Rate; rated?: number };
export type Marks = Record<string, Mark>;
/** viewed: at least one page read. studied/mastered: only when the student says so. */
export type Lecture = BookTopic & { pages: number; read: number; status: Status; next: number; viewed: boolean; studied: boolean; mastered: boolean };

const MARKS = "medquest.topicmarks.v1";
export const markKey = (fileId: string, topicId: string) => fileId + "|" + topicId;

export function readMarks(storage: Pick<Storage, "getItem">): Marks {
  try {
    const raw = JSON.parse(storage.getItem(MARKS) ?? "{}"), out: Marks = {};
    for (const [k, m] of Object.entries(raw ?? {}) as [string, any][]) {
      const ok = (n: unknown) => n === undefined || (typeof n === "number" && n > 0);
      if (m && typeof m === "object" && ok(m.studied) && ok(m.mastered)) out[k] = { studied: m.studied, mastered: m.mastered, ...(rates.includes(m.rate) ? { rate: m.rate, rated: ok(m.rated) ? m.rated : undefined } : {}) };
    }
    return out;
  } catch { return {}; }
}
/** Mastered needs studied: marking mastered also marks studied, and unmarking studied clears mastered. */
export function setMark(storage: Storage, key: string, kind: "studied" | "mastered", on: boolean, now = Date.now()) {
  const all = readMarks(storage), m = { ...all[key] };
  if (on) { m[kind] ??= now; if (kind === "mastered") m.studied ??= now; }
  else { delete m[kind]; if (kind === "studied") delete m.mastered; }
  return saveMark(storage, all, key, m);
}
function saveMark(storage: Storage, all: Marks, key: string, m: Mark) {
  if (m.studied || m.mastered || m.rate) all[key] = m; else delete all[key];
  try { storage.setItem(MARKS, JSON.stringify(all)); } catch { /* storage full or blocked */ }
  return all;
}
/** Rates a lecture; no rate takes the rating off. Studied and mastered stay as they are. */
export function setRate(storage: Storage, key: string, rate?: Rate, now = Date.now()) {
  const all = readMarks(storage), { rate: _, rated: __, ...rest } = all[key] ?? {};
  return saveMark(storage, all, key, rate ? { ...rest, rate, rated: now } : rest);
}

/** Every lecture of a book with its read pages, marks, status and the first page still unread. */
export function lectures(book: Book | null, marks: Marks = {}): Lecture[] {
  return (book?.topics ?? []).map(t => {
    const pages = t.to - t.from + 1, read = book!.read.filter(p => p >= t.from && p <= t.to).length,
      m = marks[markKey(book!.fileId, t.id)] ?? {}, studied = !!m.studied;
    let next = t.from;
    while (next <= t.to && book!.read.includes(next)) next++;
    return { ...t, pages, read, viewed: read > 0, studied, mastered: !!m.mastered,
      status: studied ? "done" : read ? "started" : "new", next: next > t.to ? t.from : next };
  });
}

export const percent = (read: number, pages: number) => (pages ? Math.round((100 * read) / pages) : 0);

/** Where the student stopped: the book's lecture at that page and its place in the book. */
export function resume(book: Book | null, page: number, marks: Marks = {}) {
  const all = lectures(book, marks), at = all.find(t => page >= t.from && page <= t.to);
  return { lecture: at, number: at ? all.indexOf(at) + 1 : 0, total: all.length };
}

type PlanLike = { id: string; exam: string; examDate: string; topics: { fileId?: string; ref?: string }[] };
export type Exam = { id: string; exam: string; examDate: string; color: number };
/** For one book: the Study Plan exams each topic is in (by topic id). color: the plan's place, for a steady color. */
export function examsByTopic(plans: PlanLike[], fileId: string) {
  const out: Record<string, Exam[]> = {};
  plans.forEach((p, color) => {
    for (const t of p.topics) if (t.fileId === fileId && t.ref && !out[t.ref]?.some(e => e.id === p.id))
      (out[t.ref] ??= []).push({ id: p.id, exam: p.exam, examDate: p.examDate, color });
  });
  return out;
}

/** Lectures grouped by the book's index pages (e.g. "Obstetrics"), in book order. */
export function sections(book: Book | null, list: Lecture[]) {
  const names = new Map((book?.indexes ?? []).map(i => [i.page, i.name]));
  const groups: { name: string; lectures: Lecture[] }[] = [];
  for (const l of list) {
    const name = (l.index && names.get(l.index)) || (l.index ? `Index page ${l.index}` : "");
    const last = groups.at(-1);
    if (last && last.name === name) last.lectures.push(l); else groups.push({ name, lectures: [l] });
  }
  return groups;
}

/** Links the student draws between two topics (both as markKey). Stored once per pair, in any order. */
export type Link = [string, string];
const LINKS = "medquest.topiclinks.v1";
export function readLinks(storage: Pick<Storage, "getItem">): Link[] {
  try {
    const a = JSON.parse(storage.getItem(LINKS) ?? "[]");
    return Array.isArray(a) ? a.filter((l: any) => Array.isArray(l) && l.length === 2 && l.every(k => typeof k === "string") && l[0] !== l[1]) : [];
  } catch { return []; }
}
const same = (l: Link, a: string, b: string) => (l[0] === a && l[1] === b) || (l[0] === b && l[1] === a);
/** Adds the link if missing, removes it if there. */
export function toggleLink(storage: Storage, a: string, b: string) {
  if (a === b) return readLinks(storage);
  const all = readLinks(storage), next = all.some(l => same(l, a, b)) ? all.filter(l => !same(l, a, b)) : [...all, [a, b] as Link];
  try { storage.setItem(LINKS, JSON.stringify(next)); } catch { /* storage full or blocked */ }
  return next;
}
export const linkedTo = (links: Link[], key: string) => links.flatMap(l => (l[0] === key ? [l[1]] : l[1] === key ? [l[0]] : []));

/** Galaxy layout: every section (chapter) is a solar system with its lectures on rings around it.
 *  A full ring spills onto the next one; systems sit side by side, at most `perRow` in a row. */
export function galaxyLayout(groups: { name: string; lectures: { id: string }[] }[], first = 135, step = 110, spacing = 118, gap = 40) {
  const nodes: Record<string, { x: number; y: number }> = {};
  const systems = groups.map(g => {
    const rings: number[] = [], caps: number[] = [], pos: [string, number, number][] = [];
    for (let r = first, room = 0; room < g.lectures.length; r += step) {
      const cap = Math.max(5, Math.floor((2 * Math.PI * r) / spacing));
      rings.push(r); caps.push(cap); room += cap;
    }
    // Share lectures across the rings by their size, so the outer ring is not left with one lonely planet.
    const all = caps.reduce((a, b) => a + b, 0), left = g.lectures.slice();
    rings.forEach((r, ri) => {
      const here = left.splice(0, ri === rings.length - 1 ? left.length : Math.round((g.lectures.length * caps[ri]) / all)), turn = ri * 0.6 - Math.PI / 2;
      here.forEach((l, i) => { const a = turn + (2 * Math.PI * i) / here.length; pos.push([l.id, Math.cos(a) * r, Math.sin(a) * r]); });
    });
    return { name: g.name, rings, pos, radius: (rings.at(-1) ?? first) + 60, x: 0, y: 0 };
  });
  const perRow = systems.length <= 2 ? systems.length : 3, rows: (typeof systems)[] = [];
  for (let i = 0; i < systems.length; i += perRow) rows.push(systems.slice(i, i + perRow));
  const rowWidth = (row: typeof systems) => row.reduce((w, s) => w + 2 * s.radius, 0) + gap * (row.length - 1);
  const width = Math.max(0, ...rows.map(rowWidth));
  let y = 0;
  for (const row of rows) {
    const tall = Math.max(...row.map(s => s.radius));
    let x = (width - rowWidth(row)) / 2;
    for (const s of row) {
      s.x = x + s.radius; s.y = y + tall;
      for (const [id, px, py] of s.pos) nodes[id] = { x: s.x + px, y: s.y + py };
      x += 2 * s.radius + gap;
    }
    y += 2 * tall + gap;
  }
  return { systems: systems.map(({ pos, ...s }) => s), nodes, width, height: Math.max(0, y - gap) };
}

/** Small lectures (a page or two) show as stars; the rest as planets that grow with their pages. */
export const bodySize = (pages: number) => (pages <= 2 ? 0 : Math.round(12 + Math.min(14, Math.sqrt(pages) * 3)));

/** Titles read from a PDF often start with a bullet or box symbol ("■ Abortion"): drop it. */
export const cleanTitle = (s: string) => s.replace(/^[^\p{L}\p{N}(]+/u, "").trim() || s.trim();

/** Splits a title into lines of about `width` characters on word breaks, never cutting it short. */
export function wrapTitle(s: string, width = 16) {
  const lines: string[] = [];
  for (const word of cleanTitle(s).split(/\s+/)) {
    const last = lines.at(-1);
    if (last !== undefined && (last + " " + word).length <= width) lines[lines.length - 1] = last + " " + word;
    else lines.push(word);
  }
  return lines;
}
