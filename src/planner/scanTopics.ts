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
const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]+/g, " ").split(" ").filter(w => w && !STOP.has(w));

/** Lines the student pastes: "Ectopic pregnancy", or with a page from someone else's copy: "Ectopic pregnancy ... 9" / "Ectopic pregnancy p. 9". */
export function parseTopicList(text: string): { title: string; hint?: number }[] {
  return text.split(/\r?\n/).map(l => l.replace(/^\s*(?:[-*\u2022]|\d{1,2}[.)])\s+/, "").trim()).filter(Boolean).map(l => {
    const m = l.match(/^(.*?)[\s.\u2026_\-:]*(?:p\.?|pp\.?|page)?\s*(\d{1,4})\s*$/i);
    return m && m[1].trim().length >= 3 ? { title: m[1].trim().replace(/[\s.\u2026_\-:]+$/, ""), hint: +m[2] } : { title: l.replace(/[\s.\u2026_\-:]+$/, "") };
  }).filter(t => t.title.length >= 2);
}

/** Finds each pasted topic in the book's own page texts (index 0 = page 1) and gives it the pages of the student's copy.
 *  A page that matches many of the topics is the contents page and is not a start page. A topic runs until the next found topic starts.
 *  Page hints only break ties (shifted by the offset the confident matches show), so another edition's numbers do not need to match. */
export function matchTopics(list: { title: string; hint?: number }[], pages: string[]): FoundTopic[] {
  const pw = pages.map(p => new Set(words(p))), pt = pages.map(p => words(p.slice(0, 400)).join(" "));
  const score = list.map(t => {
    const w = words(t.title), phrase = w.join(" ");
    return pages.map((_, i) => {
      if (!w.length) return 0;
      const frac = w.filter(x => pw[i].has(x)).length / w.length;
      if (frac < 0.75) return 0;
      return frac + (pt[i].includes(phrase) ? 2 : 0) + (pages[i].length < 3000 ? 0.1 : 0);
    });
  });
  // Contents or index pages mention most of the list: leave them out.
  const full = pages.map(p => words(p).join(" ")), phrases = list.map(t => words(t.title).join(" "));
  const crowded = pages.map((p, i) => (p.match(/(?:\.{3,}|\u2026|\s)\s*\d{1,4}\s*(?:\n|$)/g) ?? []).length >= 6 && /\.{3,}|\u2026/.test(p) ||
    phrases.filter(ph => ph && full[i].includes(ph)).length > Math.max(1, list.length * 0.4));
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
    const from = start[i];
    if (!from) return { title: t.title };
    const next = order.find(p => p > from);
    return { title: t.title, from, to: Math.max(from, (next ?? pages.length + 1) - 1) };
  });
}
