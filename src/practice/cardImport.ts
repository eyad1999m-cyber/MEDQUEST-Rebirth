export type Pair = { front: string; back: string; lecture?: string; page?: number };
const str = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v).trim() : "");

/** Every card in the JSON, however it is nested (a "cards" or "flashcards" list, decks, lectures). */
function found(x: unknown, lecture = ""): Pair[] {
  if (Array.isArray(x)) return x.length === 2 && x.every(v => typeof v === "string") ? [{ front: str(x[0]), back: str(x[1]) }] : x.flatMap(v => found(v, lecture));
  if (!x || typeof x !== "object") return [];
  const c = x as Record<string, unknown>, front = str(c.front ?? c.question ?? c.q), back = str(c.back ?? c.answer ?? c.a), own = str(c.lecture) || lecture;
  const page = Math.floor(Number(c.page)); // the book page it was made from, when the JSON says it
  if (front || back) return [{ front, back, ...(own ? { lecture: own } : {}), ...(page > 0 ? { page } : {}) }];
  return Object.values(c).flatMap(v => (v && typeof v === "object" ? found(v, own) : []));
}

/** Cards from pasted text or a file: JSON, or one card per line as `front | back` (a tab works too). null = not readable. */
export function parseCards(input: string): Pair[] | null {
  const s = input.replace(/^\uFEFF/, "").trim().replace(/^```(?:json)?\s*|\s*```$/g, "");
  // AI answers often put words around the JSON, and iPhones turn straight quotes into curly ones.
  const from = s.search(/[[{]/), body = from < 0 ? "" : s.slice(from, Math.max(s.lastIndexOf("]"), s.lastIndexOf("}")) + 1);
  if (body && /["“”]/.test(body)) {
    const x = [body, body.replace(/[“”„]/g, '"')].reduce<unknown>((got, t) => { if (got !== undefined) return got; try { return JSON.parse(t.replace(/,(\s*[\]}])/g, "$1")); } catch { return undefined; } }, undefined);
    const out = found(x);
    if (out.length) return out.every(c => c.front && c.back) ? out : null; // not JSON after all: try it as lines
  }
  const lines = s.split(/\r?\n/).filter(l => l.trim());
  const out = lines.map(l => { const m = /^(.*?)\s*(?:\t|\|)\s*(.*)$/.exec(l.trim()); return { front: m?.[1] ?? "", back: m?.[2] ?? "" }; });
  return out.length && out.every(c => c.front && c.back) ? out : null;
}
