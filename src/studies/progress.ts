// My Studies: lecture progress from book topics and read pages, and the student's own marks.
// Pure, so it runs in node tests.
import type { Book, BookTopic } from "../bookTopics"; // types only: node tests import this file directly

export type Status = "new" | "started" | "done";
/** Marks the student sets by hand: when a lecture was confirmed studied and mastered. */
export type Mark = { studied?: number; mastered?: number };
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
      if (m && typeof m === "object" && ok(m.studied) && ok(m.mastered)) out[k] = { studied: m.studied, mastered: m.mastered };
    }
    return out;
  } catch { return {}; }
}
/** Mastered needs studied: marking mastered also marks studied, and unmarking studied clears mastered. */
export function setMark(storage: Storage, key: string, kind: "studied" | "mastered", on: boolean, now = Date.now()) {
  const all = readMarks(storage), m = { ...all[key] };
  if (on) { m[kind] ??= now; if (kind === "mastered") m.studied ??= now; }
  else { delete m[kind]; if (kind === "studied") delete m.mastered; }
  if (m.studied || m.mastered) all[key] = m; else delete all[key];
  try { storage.setItem(MARKS, JSON.stringify(all)); } catch { /* storage full or blocked */ }
  return all;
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

/** Orbit layout: each section starts its own ring around the centre; a full ring spills onto the next one.
 *  Returns node centres (x, y), ring radii and where each section's label sits. */
export function orbitLayout(groups: { name: string; lectures: { id: string }[] }[], first = 230, step = 130, spacing = 112) {
  const nodes: Record<string, { x: number; y: number }> = {}, rings: number[] = [], labels: { name: string; x: number; y: number }[] = [];
  let r = first;
  for (const g of groups) {
    let left = g.lectures.slice(), labelled = false;
    while (left.length) {
      const cap = Math.max(4, Math.floor((2 * Math.PI * r) / spacing)), here = left.splice(0, cap);
            // Start half a step past the top, so the section's label at the top of its ring sits between two nodes.
      const turn = -Math.PI / 2 + Math.PI / here.length;
      here.forEach((l, i) => { const a = turn + (2 * Math.PI * i) / here.length; nodes[l.id] = { x: Math.cos(a) * r, y: Math.sin(a) * r }; });
      if (!labelled && g.name) { labels.push({ name: g.name, x: 0, y: -r }); labelled = true; }
      rings.push(r);
      r += step;
    }
  }
  return { nodes, rings, labels, size: 2 * ((rings.at(-1) ?? first) + 90) };
}
