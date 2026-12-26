export type Pair = { front: string; back: string; lecture?: string };
const str = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v).trim() : "");

/** Cards from pasted text or a file: JSON, or one card per line as `front | back` (a tab works too). null = not readable. */
export function parseCards(input: string): Pair[] | null {
  const s = input.replace(/^\uFEFF/, "").trim().replace(/^```(?:json)?\s*|\s*```$/g, "");
  if (/^[[{]/.test(s)) {
    try {
      const x = JSON.parse(s), list: unknown = Array.isArray(x) ? x : x.cards;
      if (!Array.isArray(list)) return null;
      const out = list.map((c: any) => (Array.isArray(c) ? { front: str(c[0]), back: str(c[1]) } : { front: str(c?.front ?? c?.question ?? c?.q), back: str(c?.back ?? c?.answer ?? c?.a), ...(str(c?.lecture) ? { lecture: str(c.lecture) } : {}) }));
      return out.length && out.every(c => c.front && c.back) ? out : null;
    } catch { return null; }
  }
  const lines = s.split(/\r?\n/).filter(l => l.trim());
  const out = lines.map(l => { const m = /^(.*?)\s*(?:\t|\|)\s*(.*)$/.exec(l.trim()); return { front: m?.[1] ?? "", back: m?.[2] ?? "" }; });
  return out.length && out.every(c => c.front && c.back) ? out : null;
}
