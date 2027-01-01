// Pure helpers for the words a scanned page or a picture was read into (kept apart from ocr.ts so tests can load them).
import type { OcrWord } from "./ocr";

/** Drops what is probably a drawing misread as text: a lone symbol, or a "word" with no letters or digits. They would only get big selectable boxes over pictures. */
export const cleanWords = (words: OcrWord[]) => words.filter(w => /[\p{L}\p{N}]/u.test(w.t) && (w.t.length > 1 || /[\p{N}aAI]/u.test(w.t)));

/** Words in reading order for a page with columns: a line is cut where the gap between words is wide (the gutter), and the pieces are read column by column.
 *  Without this a drag down one column selects the words of the next column too. aspect is the page's height / width. */
export function columnOrder(words: OcrWord[], aspect: number): OcrWord[] {
  const lines = new Map<number, OcrWord[]>();
  for (const w of words) { const k = w.l ?? Math.round(w.y * 200); lines.set(k, [...(lines.get(k) ?? []), w]); }
  const runs: OcrWord[][] = [];
  for (const l of lines.values()) {
    l.sort((a, b) => a.x - b.x);
    let run: OcrWord[] = [];
    for (const w of l) {
      const last = run[run.length - 1];
      if (last && w.x - (last.x + last.w) > 2.5 * w.h * aspect) { runs.push(run); run = []; }
      run.push(w);
    }
    if (run.length) runs.push(run);
  }
  type Col = { x0: number; x1: number; runs: OcrWord[][] };
  const cols: Col[] = [];
  for (const r of runs.sort((a, b) => a[0].y - b[0].y)) {
    const x0 = r[0].x, x1 = r[r.length - 1].x + r[r.length - 1].w;
    const at = cols.find(c => Math.min(c.x1, x1) - Math.max(c.x0, x0) >= 0.5 * Math.min(c.x1 - c.x0, x1 - x0));
    if (at) at.runs.push(r); else cols.push({ x0, x1, runs: [r] });
  }
  return cols.sort((a, b) => a.x0 - b.x0).flatMap(c => c.runs.flat());
}
