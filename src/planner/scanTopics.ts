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

