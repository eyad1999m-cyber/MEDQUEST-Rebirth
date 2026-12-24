// Pure helpers for reading a scanned book's topics with the AI (kept free of PDF.js so tests can load them).
import { topicsFromOutline } from "../bookTopics.ts";

export type FoundTopic = { title: string; ref?: string; from?: number; to?: number; questions?: number };

/** Page numbers from text like "1-3, 5" (at most `max`, within the book). */
export function parsePages(text: string, numPages: number, max = 4) {
  const out = new Set<number>();
  for (const part of text.split(/[,\s]+/)) {
    const m = part.match(/^(\d+)(?:-(\d+))?$/);
    if (!m) continue;
    for (let n = +m[1]; n <= +(m[2] ?? m[1]) && out.size < max; n++) if (n >= 1 && n <= numPages) out.add(n);
  }
  return [...out].sort((a, b) => a - b);
}

/** Topics from the AI's reply: JSON {"topics":[{"title","page"}]} (also inside ```json fences). Entries with pages run until the
 *  next one starts; with no pages at all the titles alone are kept. */
export function topicsFromAi(reply: string, numPages: number): FoundTopic[] {
  let list: unknown;
  try { list = JSON.parse(reply.slice(reply.indexOf("{"), reply.lastIndexOf("}") + 1)).topics; } catch { return []; }
  if (!Array.isArray(list)) return [];
  const items = list.flatMap(t => typeof t?.title === "string" && t.title.trim() ? [{ title: t.title.replace(/\s+/g, " ").trim().slice(0, 120), page: Number.isSafeInteger(t.page) && t.page >= 1 && t.page <= numPages ? t.page as number : 0 }] : []);
  const paged = items.filter(t => t.page);
  if (paged.length >= items.length / 2 && paged.length) return topicsFromOutline(paged, numPages).map(t => ({ title: t.title, ref: t.id, from: t.from, to: t.to }));
  return items.map(t => ({ title: t.title }));
}


const STOP = new Set(["the", "and", "for", "with", "of", "in", "to", "a", "an", "on", "its", "from", "during"]);
const words = (s: string) => s.toLowerCase().replace(/^\s*(?:lecture|lec|l)\s*\d+\s*[.:)\-]*/, "").replace(/[^a-z0-9\u0600-\u06ff]+/g, " ").split(" ").filter(w => w && !STOP.has(w));

export type ListTopic = { title: string; hint?: number; pdf?: [number, number] };
const RANGE = "(\\d{1,4})(?:\\s*(?:-|\u2013|to)\\s*p?\\.?\\s*(\\d{1,4}))?"; // one page, a range, or "from p99 to" with no end
const PDF_LINE = new RegExp("^\\s*pdf\\b[\\s:(=-]*" + RANGE, "i"), BOOK_LINE = new RegExp("^\\s*(?:from\\s+)?(?:pp?\\.?|pages?)\\s*" + RANGE, "i");
/** Lines the student pastes: "Ectopic pregnancy", or with a page from someone else's copy: "Ectopic pregnancy ... 9" / "Ectopic pregnancy p. 9".
 *  A topic can be followed by "From p47 to p53" (the other copy's pages, only a hint) and "PDF (53-59)" (the pages in the student's own PDF, used as they are). */
export function parseTopicList(text: string): ListTopic[] {
  const out: ListTopic[] = [], pdfs: { r: [number, number]; after: number }[] = [], books: { n: number; after: number }[] = [];
  // Several lectures pasted on one line ("L34. ... L35. ...") are separate topics.
  for (const raw of text.split(/\r?\n/).flatMap(x => x.split(/\s+(?=L\s?\d{1,3}\s*[.:)]\s)/))) {
    const l = raw.replace(/^\s*(?:[-*\u2022\u2013\u2014]+|\d{1,2}[.)])\s*/, "").trim();
    if (!l) continue;
    const pdf = l.match(PDF_LINE), book = l.match(BOOK_LINE);
    const orphan = !out.length || out[out.length - 1].title === ""; // only page lines: each one is a topic by itself
    if (pdf && orphan) { out.push({ title: "", pdf: [+pdf[1], Math.max(+pdf[1], +(pdf[2] ?? pdf[1]))] }); continue; }
    if (book && orphan) continue; // the other copy's pages alone say nothing about this PDF
    if (pdf && out.length) { pdfs.push({ r: [+pdf[1], Math.max(+pdf[1], +(pdf[2] ?? pdf[1]))], after: out.length }); continue; }
    if (book && out.length) { books.push({ n: +book[1], after: out.length }); continue; }
    const m = l.match(/^(.*?)[\s.\u2026_\-:]*(?:p\.?|pp\.?|page)?\s*(\d{1,4})\s*$/i);
    const t = m && m[1].trim().length >= 3 ? { title: m[1].trim().replace(/[\s.\u2026_\-:]+$/, ""), hint: +m[2] } : { title: l.replace(/[\s.\u2026_\-:]+$/, "") };
    if (t.title.length >= 2) out.push(t);
  }
  // The page lines follow their topic, or come as a block after all topics, in the same order.
  if (out.length && out.every(t => t.title === "")) return out;
  // More page lines than titles, all after the last title: the first ones belong to the titles in order, the rest are topics of pages only.
  if (pdfs.length > out.length && pdfs.every(x => x.after === out.length)) {
    const n = out.length;
    pdfs.forEach((x, k) => { if (k < n) out[k].pdf = x.r; else out.push({ title: "", pdf: x.r }); });
    books.slice(0, n).forEach((x, k) => { out[k].hint = x.n; });
    return out;
  }
  const at = <T extends { after: number }>(a: T[], k: number) => (a.length === out.length ? a[k] : a.find(x => x.after === k + 1));
  out.forEach((t, k) => {
    const pd = at(pdfs, k), bk = at(books, k);
    if (pd) t.pdf = pd.r;
    if (bk) t.hint = bk.n;
  });
  return out;
}

/** Finds each pasted topic in the book's own page texts (index 0 = page 1) and gives it the pages of the student's copy.
 *  A page that matches many of the topics is the contents page and is not a start page. A topic runs until the next found topic starts.
 *  Page hints only break ties (shifted by the offset the confident matches show), so another edition's numbers do not need to match. */
export function matchTopics(list: ListTopic[], pages: string[]): FoundTopic[] {
  const pw = pages.map(p => new Set(words(p))), pt = pages.map(p => words(p.slice(0, 400)).join(" "));
  // A title may be a few subjects ("GDM, cardiac disease, Vomiting"): a page that has the whole title or any one part of it matches.
  const score = list.map(t => {
    const parts = [t.title, ...t.title.split(/[,;\u060c]|\band\b|\//i).filter(x => x.trim().length > 2)].map(x => ({ w: words(x), k: x === t.title ? 1 : 0.9 }));
    return pages.map((_, i) => Math.max(0, ...parts.map(({ w, k }) => {
      if (!w.length) return 0;
      const frac = w.filter(x => pw[i].has(x)).length / w.length;
      if (frac < 0.75) return 0;
      return k * (frac + (pt[i].includes(w.join(" ")) ? 2 : 0)) + (pages[i].length < 3000 ? 0.1 : 0);
    })));
  });
  // Contents or index pages mention most of the list: leave them out.
  const full = pages.map(p => words(p).join(" ")), phrases = list.map(t => words(t.title).join(" "));
  const leaders = (p: string) => (p.match(/(?:\.{3,}|\u2026)\s*\d{1,4}/g) ?? []).length;
  const crowded = pages.map((p, i) => leaders(p) >= 3 || phrases.filter(ph => ph && full[i].includes(ph)).length > Math.max(1, list.length * 0.4));
  const best = (s: number[], skip: (i: number) => boolean, near?: number) => {
    let at = -1;
    for (let i = 0; i < s.length; i++) {
      if (skip(i) || s[i] <= 0) continue;
      if (at < 0 || s[i] > s[at] + 0.05 || (Math.abs(s[i] - s[at]) <= 0.05 && near !== undefined && Math.abs(i + 1 - near) < Math.abs(at + 1 - near))) at = i;
    }
    return at + 1 || undefined;
  };
  const first = score.map(s => best(s, i => crowded[i]));
  const shifts = list.flatMap((t, i) => t.hint && first[i] ? [first[i]! - t.hint] : []).sort((a, b) => a - b), offset = shifts.length ? shifts[(shifts.length - 1) >> 1] : 0;
  const start = list.map((t, i) => (t.hint ? best(score[i], j => crowded[j], t.hint + offset) : first[i]));
  const order = start.flatMap((p, i) => (p ? [p] : [])).sort((a, b) => a - b);
  return list.map((t, i) => {
    if (t.pdf && t.pdf[0] <= pages.length) return { title: t.title || `Pages ${t.pdf[0]}\u2013${Math.min(t.pdf[1], pages.length)}`, from: t.pdf[0], to: Math.min(t.pdf[1], pages.length) }; // the student's own PDF pages
    const from = start[i];
    if (!from) return { title: t.title };
    const next = order.find(p => p > from);
    return { title: t.title, from, to: Math.max(from, (next ?? pages.length + 1) - 1) };
  });
}
