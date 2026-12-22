/** Card highlights keep one string per highlight: "g:words" (colour letter + words). A string with no prefix is yellow (older cards). */
export const COLORS = { y: "Yellow", g: "Green", r: "Red", b: "Blue" } as const;
export type Color = keyof typeof COLORS;
const split = (h: string): { c: Color; t: string } => (/^[ygrb]:/.test(h) ? { c: h[0] as Color, t: h.slice(2) } : { c: "y", t: h });

/** Cuts text into parts; where highlights overlap, the one added last wins. */
export function paint(text: string, highlights: string[]) {
  const col = new Array<Color | "">(text.length).fill(""), lower = text.toLowerCase();
  for (const { c, t } of highlights.map(split)) for (let at = lower.indexOf(t.toLowerCase()); t && at >= 0; at = lower.indexOf(t.toLowerCase(), at + t.length)) col.fill(c, at, at + t.length);
  const parts: { text: string; color: Color | "" }[] = [];
  for (let i = 0; i < text.length; i++) {
    const last = parts.at(-1);
    if (last && last.color === col[i]) last.text += text[i]; else parts.push({ text: text[i], color: col[i] });
  }
  return parts;
}
/** Adds a highlight in this colour. Selecting already-highlighted words in the same colour removes it; in another colour recolours it. */
export function paintWith(highlights: string[], chosen: string, color: Color) {
  const w = chosen.trim(), lw = w.toLowerCase();
  if (!w) return highlights;
  const inside = highlights.filter(h => { const t = split(h).t.toLowerCase(); return lw.includes(t) || t.includes(lw); });
  const rest = highlights.filter(h => !inside.includes(h));
  return inside.length && inside.every(h => split(h).c === color) ? rest : [...rest, `${color}:${w}`];
}
/** True when choosing these words in this colour would remove a highlight. */
export const removes = (highlights: string[], chosen: string, color: Color) => paintWith(highlights, chosen, color).length < highlights.length;
