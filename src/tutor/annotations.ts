// Reader annotations and the context the reader sends to Professor AI.
// Pure data helpers (no DOM, no storage) so they can be tested with node --test.

export const categories = {
  Important: "#ffd84a",
  "Exam Point": "#ff7a8a",
  Confusing: "#b08cff",
  Revise: "#4be6a0",
} as const;
/** One of the four named ones, or a colour the student added. */
export type Category = keyof typeof categories | `#${string}`;

/** A rectangle in page-relative units (0..1 of page width/height), so it survives zoom changes. */
export type Rect = { x: number; y: number; w: number; h: number };

type Base = { id: string; fileId: string; page: number; created: number };
export type Highlight = Base & {
  kind: "highlight";
  text: string;
  category: Category;
  rects: Rect[];
  /** Character offsets in the page's text content, kept as a second anchor next to the rects. */
  start: number;
  end: number;
  /** JPEG (base64, no prefix) of a box drawn with "Select an area", for scanned pages that have no text. */
  image?: string;
};
/** One pen line on a notebook page, points in shares of that page. */
export type InkLine = { points: [number, number][]; color: string; width: number; style?: string; press?: number[]; opacity?: number; tool?: "marker" };
/** ink: written with the pen, a page of the study notebook; body is then its title. */
export type Pic = { src: string; x: number; y: number; w: number; h: number };
export type Note = Base & { kind: "note"; body: string; quote?: string; rects?: Rect[]; ink?: InkLine[]; /** pictures on a notebook sheet, in shares of the sheet; kept on this device only */ pics?: Pic[] };
export type Bookmark = Base & { kind: "bookmark"; title: string };
/** Points are page-relative like Rect. */
/** tool "cover" is a solid bar that hides text until clicked (self-test); tool "marker" is a wide see-through line over text; tool "shape" goes from points[0] to points[1] and its style names it; tool "fill" is a painted area, its points the outline; tool "text" is typed text between points[0] (top left) and points[1] (bottom right), width is its font size (older drawings have no tool and are pens). */
export type Drawing = Base & { kind: "drawing"; color: string; width: number; points: [number, number][]; tool?: "pen" | "marker" | "cover" | "image" | "shape" | "text" | "fill"; /** the words a cover hides or a marker marks, or the typed text */ text?: string; /** a shape painted inside */ fill?: boolean; /** the pen a shape is drawn with */ ink?: string; /** how wide the line is at each point, from the pressure of a stylus (1 = width) */ press?: number[]; /** pen type and see-through level (older pens have none: a plain ball pen) */ style?: string; opacity?: number; /** an uploaded picture on the page: a data URL, placed between points[0] (top left) and points[1] (bottom right) */ src?: string };
export type Annotation = Highlight | Note | Bookmark | Drawing;
export type Kind = Annotation["kind"];

let serial = 0;
export function annotationId() {
  return Date.now().toString(36) + "-" + (++serial).toString(36);
}

export function normalizeRects(rects: { left: number; top: number; width: number; height: number }[], page: { left: number; top: number; width: number; height: number }): Rect[] {
  const round = (n: number) => Math.round(n * 10000) / 10000;
  return rects
    .filter(r => r.width > 0.5 && r.height > 0.5)
    .map(r => ({
      x: round((r.left - page.left) / page.width),
      y: round((r.top - page.top) / page.height),
      w: round(r.width / page.width),
      h: round(r.height / page.height),
    }))
    .filter(r => r.x < 1 && r.y < 1 && r.x + r.w > 0 && r.y + r.h > 0);
}

/** Finds where a selected string sits in the page text so it can be re-anchored on reopen. */
export function textOffsets(pageText: string, selected: string, near = 0) {
  const squash = (s: string) => s.replace(/\s+/g, " ").trim();
  const needle = squash(selected);
  if (!needle) return { start: -1, end: -1 };
  const hay = squash(pageText);
  let best = -1;
  for (let i = hay.indexOf(needle); i !== -1; i = hay.indexOf(needle, i + 1))
    if (best === -1 || Math.abs(i - near) < Math.abs(best - near)) best = i;
  return best === -1 ? { start: -1, end: -1 } : { start: best, end: best + needle.length };
}

export type Match = { page: number; index: number; snippet: string };
/** Case-insensitive search across pages; returns every hit with a short snippet. */
export function searchPages(pages: string[], query: string, limit = 200): Match[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  const out: Match[] = [];
  pages.forEach((text, i) => {
    const lower = text.toLowerCase();
    for (let at = lower.indexOf(q); at !== -1 && out.length < limit; at = lower.indexOf(q, at + q.length))
      out.push({ page: i + 1, index: at, snippet: (at > 30 ? "…" : "") + text.slice(Math.max(0, at - 30), at + q.length + 40).replace(/\s+/g, " ") + "…" });
  });
  return out;
}

export function label(a: Annotation) {
  switch (a.kind) {
    case "highlight": return a.text;
    case "note": return a.body;
    case "bookmark": return a.title;
    case "drawing": return a.tool === "cover" ? a.text || "Cover" : a.tool === "marker" ? a.text || "Highlight" : a.tool === "image" ? "Picture" : a.tool === "text" ? a.text || "Text" : "Drawing";
  }
}

export function sortForList(list: Annotation[]) {
  return [...list].sort((a, b) => a.page - b.page || a.created - b.created);
}

// ---- Professor AI context ----

export const tools = [
  "Explain",
  "Translate",
  "Simplify",
  "Summarize",
  "Compare",
  "Mnemonics",
  "Clinical Correlation",
  "Exam Tips",
  "Common Traps",
  "Generate Questions",
  "Generate Flashcards",
] as const;
export type Tool = (typeof tools)[number];
export const levels = ["Very Simple", "Medical Student", "Advanced/Exam Level"] as const;
export type Level = (typeof levels)[number];

export type Quote = { text: string; page: number; category?: string; image?: string };
export type ReaderContext = {
  fileName: string;
  scope: "selection" | "page" | "topic";
  page: number;
  quotes: Quote[];
  /** Surrounding page text, trimmed, for "context" around a selection. */
  pageText?: string;
  topic?: string;
  /** Lecture (book topic) the request comes from, when the book's topics are set. */
  lecture?: string;
  tool: Tool;
  level: Level;
};

/** The visible chat prompt for a reader request. */
export function contextPrompt(c: ReaderContext) {
  const where = `${c.fileName} · p. ${c.page}${c.lecture ? " · " + c.lecture : ""}`;
  if (c.scope === "topic") return `${c.tool}: ${c.topic || "this topic"} (${c.fileName}) · ${c.level}`;
  if (c.scope === "page") return `${c.tool} page ${c.page} of ${c.fileName} · ${c.level}`;
  const quotes = c.quotes.map(q => `“${q.text.length > 160 ? q.text.slice(0, 157) + "…" : q.text}” (p. ${q.page})`).join("\n");
  return `${c.tool} · ${c.level}\n${quotes}\n— ${where}`;
}

/** Trims surrounding page text to a window around the first quote. */
export function surrounding(pageText: string, quote: string, radius = 300) {
  const { start, end } = textOffsets(pageText, quote);
  const text = pageText.replace(/\s+/g, " ").trim();
  if (start < 0) return text.slice(0, radius * 2);
  return (start > radius ? "…" : "") + text.slice(Math.max(0, start - radius), end + radius) + (end + radius < text.length ? "…" : "");
}
