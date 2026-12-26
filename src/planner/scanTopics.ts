// Pure helpers for reading a scanned book's topics with the AI (kept free of PDF.js so tests can load them).
import { topicsFromOutline } from "../bookTopics.ts";

export type FoundTopic = { title: string; ref?: string; from?: number; to?: number; questions?: number; ranges?: [number, number][] };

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

export type ListTopic = { title: string; hint?: number; ranges?: [number, number][] };
const BOOK_LINE = /^\s*(?:from\s+)?(?:pp?\.?|pages?)\s*(\d{1,4})/i;
/** "PDF(56-57)", "PDF 60", "PDF (56-57, 60-65)": every page or range after the word PDF, in order. null when the line is not a PDF line. */
function pdfRanges(l: string): [number, number][] | null {
  const m = l.match(/^\s*pdf\b(.*)$/i);
  if (!m) return null;
  const rest = m[1].replace(/\bto\b/gi, "-").split(/[a-z]/i)[0]; // numbers only up to the first word (a title may follow on the same line)
  const rs = [...rest.matchAll(/(\d{1,4})(?:\s*(?:-|\u2013|to)\s*(\d{1,4}))?/g)].map(x => [+x[1], Math.max(+x[1], +(x[2] ?? x[1]))] as [number, number]);
  return rs.length ? rs : null;
}
/** Lines the student pastes: "Ectopic pregnancy", or with a page from someone else's copy: "Ectopic pregnancy ... 9" / "Ectopic pregnancy p. 9".
 *  A topic can be followed by "From p47 to p53" (the other copy's pages, only a hint) and "PDF (53-59)" (the pages in the student's own PDF, used as they are). */
export function parseTopicList(text: string): ListTopic[] {
  // Text pasted from chats and documents: drop invisible direction marks, read Arabic-Indic digits and the full-width brackets/dashes.
  text = text.replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, "").replace(/[\u0660-\u0669]/g, d => String(d.charCodeAt(0) - 0x660)).replace(/[\uff08\u3010]/g, "(").replace(/[\uff09\u3011]/g, ")").replace(/[\u2012\u2014\u2212\uff0d]/g, "-");
  const out: ListTopic[] = [], pdfs: { r: [number, number][]; after: number }[] = [], books: { n: number; after: number }[] = [];
  // Several lectures pasted on one line ("L34. ... L35. ...") are separate topics.
  let pagesSeen = true; // page lines seen since the last title
  for (const raw of text.split(/\r?\n/).flatMap(x => x.split(/\s+(?=L\s?\d{1,3}\s*[.:)]\s*[A-Za-z])/))) {
    const l = raw.replace(/^\s*(?:[-*\u2022\u2013\u2014]+|\d{1,2}[.)])\s*/, "").trim();
    if (!l) continue;
    const pdf = pdfRanges(l), book = l.match(BOOK_LINE);
    const orphan = !out.length || out[out.length - 1].title === ""; // only page lines: each one is a topic by itself
    if (pdf || book) pagesSeen = true;
    if (pdf && orphan) { out.push({ title: "", ranges: pdf }); continue; }
    if (book && orphan) continue; // the other copy's pages alone say nothing about this PDF
    if (pdf && out.length) { pdfs.push({ r: pdf, after: out.length }); continue; }
    if (book && out.length) { books.push({ n: +book[1], after: out.length }); continue; }
    // A numbered lecture title that wrapped onto the next line ("L32. RH incompatibility, Anemia" / "disorders") continues the title.
    const last = out[out.length - 1];
    if (last && !pagesSeen && /^L\s?\d/i.test(last.title) && !/^L\s?\d/i.test(l)) { last.title += " " + l; continue; }
    pagesSeen = false;
    const m = l.match(/^(.*?)[\s.\u2026_\-:]*(?:p\.?|pp\.?|page)?\s*(\d{1,4})\s*$/i);
    const t = m && m[1].trim().length >= 3 ? { title: m[1].trim().replace(/[\s.\u2026_\-:]+$/, ""), hint: +m[2] } : { title: l.replace(/[\s.\u2026_\-:]+$/, "") };
    if (t.title.length >= 2) out.push(t);
  }
  // The page lines follow their topic, or come as a block after all topics, in the same order.
  if (out.length && out.every(t => t.title === "")) return out;
  // A topic's page lines follow it (several lines = several ranges of the same topic), or come as one block after all topics, in the same order.
  const block = out.length > 1 && pdfs.every(x => x.after === out.length);
  if (block && pdfs.length > out.length) { // more page lines than titles: the first ones belong to the titles, the rest are topics of pages only
    pdfs.forEach((x, k) => { if (k < out.length) out[k].ranges = x.r; else out.push({ title: "", ranges: x.r }); });
    books.slice(0, out.length).forEach((x, k) => { out[k].hint = x.n; });
    return out;
  }
  out.forEach((t, k) => {
    const mine = block && pdfs.length === out.length ? [pdfs[k]] : pdfs.filter(x => x.after === k + 1);
    if (mine.length) t.ranges = mine.flatMap(x => x.r);
    const bk = block && books.length === out.length && books.every(x => x.after === out.length) ? books[k] : books.find(x => x.after === k + 1);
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
    const rs = (t.ranges ?? []).filter(x => x[0] <= pages.length).map(x => [x[0], Math.min(x[1], pages.length)] as [number, number]); // the student's own PDF pages, as given
    if (rs.length) return { title: t.title || `Pages ${pagesLabel(rs)}`, from: rs[0][0], to: rs[rs.length - 1][1], ranges: rs };
    const from = start[i];
    if (!from) return { title: t.title };
    const next = order.find(p => p > from);
    return { title: t.title, from, to: Math.max(from, (next ?? pages.length + 1) - 1) };
  });
}

/** How heavy each page is to study, from how much text it holds against the book's usual page (median): 1 = usual, between 0.6 and 1.8.
 *  A text-packed page takes longer than a page with a figure and a few lines. All 1 when the book has no text (scanned). */
export function pageWeights(pages: string[]): number[] {
  const counts = pages.map(p => (p.trim() ? p.trim().split(/\s+/).length : 0)), full = counts.filter(c => c > 20).sort((a, b) => a - b);
  if (full.length < 5) return pages.map(() => 1);
  const usual = full[(full.length - 1) >> 1];
  return counts.map(c => Math.round(Math.min(1.8, Math.max(0.6, c / usual)) * 100) / 100);
}
/** The average weight of a topic's pages. */
export const topicWeight = (t: { from?: number; to?: number; ranges?: [number, number][] }, w: number[]) => {
  const ps = topicRanges(t).flatMap(([x, y]) => Array.from({ length: y - x + 1 }, (_, i) => w[x + i - 1] ?? 1));
  return ps.length ? ps.reduce((a, b) => a + b, 0) / ps.length : 1;
};

/** Pages a topic covers: its separate ranges when it has them, else from..to. */
export const topicRanges = (t: { from?: number; to?: number; ranges?: [number, number][] }): [number, number][] => t.ranges?.length ? t.ranges : t.from && t.to ? [[t.from, t.to]] : [];
export const pageCount = (t: { from?: number; to?: number; ranges?: [number, number][] }) => topicRanges(t).reduce((a, [x, y]) => a + y - x + 1, 0);
/** "56–57, 60–65" (a single page shows once). */
export const pagesLabel = (rs: [number, number][]) => rs.map(([x, y]) => (x === y ? String(x) : `${x}\u2013${y}`)).join(", ");
