// The student's own side menu: order of groups and pages, hidden pages, folded groups. Saved on this device.
import { useSyncExternalStore } from "react";

export type Layout = { groups: [group: string, pages: string[]][]; hidden: string[]; folded: string[] };
/** Holds the menu editor, so it can never be hidden. */
export const LOCKED = "Guide";
export const MENU_KEY = "medquest.menu.v1";

const names = (x: unknown) => (Array.isArray(x) ? x.filter((n) => typeof n === "string") : []) as string[];
/** The saved layout against the pages this version has: gone pages drop out, new ones join the end of their own group. */
export function fit(saved: unknown, base: Layout["groups"]): Layout {
  const s = (saved && typeof saved === "object" ? saved : {}) as Partial<Layout>;
  const known = new Set(base.flatMap(([, pages]) => pages)), seen = new Set<string>();
  const once = (n: string) => !seen.has(n) && !!seen.add(n);
  const groups = (Array.isArray(s.groups) ? s.groups : [])
    .filter((g) => Array.isArray(g) && base.some(([b]) => b === g[0]) && once(g[0]))
    .map(([g, pages]): Layout["groups"][number] => [g, names(pages).filter((p) => known.has(p) && once(p))]);
  for (const [g, pages] of base) {
    if (once(g)) groups.push([g, []]);
    groups.find(([n]) => n === g)![1].push(...pages.filter(once));
  }
  return { groups, hidden: names(s.hidden).filter((p) => known.has(p) && p !== LOCKED), folded: names(s.folded).filter((g) => base.some(([b]) => b === g)) };
}

/** Puts a page or a whole group right after another one. A page after a group's name comes first in it; null means the very top. */
export function put(l: Layout, name: string, after: string | null): Layout {
  if (name === after) return l;
  const own = l.groups.find(([g]) => g === name);
  if (own) {
    const rest = l.groups.filter((g) => g !== own);
    rest.splice(rest.findIndex(([g]) => g === after) + 1, 0, own);
    return { ...l, groups: rest };
  }
  const target = l.groups.findIndex(([g, pages], i) => (after === null ? i === 0 : g === after || pages.includes(after)));
  return { ...l, groups: l.groups.map(([g, pages], i) => {
    const rest = pages.filter((p) => p !== name);
    if (i === target) rest.splice(rest.indexOf(after ?? "") + 1, 0, name);
    return [g, rest];
  }) };
}

/** One step up or down; a page at the edge of its group crosses into the next one. Returns the same layout when there is nowhere to go. */
export function step(l: Layout, name: string, by: -1 | 1): Layout {
  const group = l.groups.findIndex(([g]) => g === name);
  // Rows as the editor shows them; for a group, only the group names count.
  const rows = group >= 0 ? l.groups.map(([g]) => g) : l.groups.flatMap(([g, pages]) => [g, ...pages]);
  const i = rows.indexOf(name), to = by < 0 ? i - 2 : i + 1;
  if (to >= rows.length || (group >= 0 ? to < -1 : to < 0)) return l;
  return put(l, name, rows[to] ?? null);
}
export const toggle = (list: string[], name: string) => (list.includes(name) ? list.filter((n) => n !== name) : [...list, name]);

const subs = new Set<() => void>();
let raw: string | null | undefined, now: Layout;
function read(base: Layout["groups"]) {
  let text: string | null = null;
  try { text = localStorage.getItem(MENU_KEY); } catch { /* storage blocked */ }
  if (raw !== text || !now) {
    raw = text;
    let saved: unknown;
    try { saved = JSON.parse(text ?? "null"); } catch { /* damaged entry: start from the default menu */ }
    now = fit(saved, base);
  }
  return now;
}
/** null brings the default menu back. */
export function saveLayout(l: Layout | null) {
  try { if (l) localStorage.setItem(MENU_KEY, JSON.stringify(l)); else localStorage.removeItem(MENU_KEY); } catch { /* storage blocked */ }
  subs.forEach((f) => f());
}
const listen = (f: () => void) => { subs.add(f); addEventListener("storage", f); return () => { subs.delete(f); removeEventListener("storage", f); }; };
export const useLayout = (base: Layout["groups"]) => useSyncExternalStore(listen, () => read(base));
