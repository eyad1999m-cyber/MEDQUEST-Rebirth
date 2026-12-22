// Review state of a lecture, read from the flashcards the student made under it. Standalone: it only reads localStorage.
export type ReviewState = "none" | "due" | "done";
export type Review = { state: ReviewState; total: number; due: number; subject: string; lecture: string };
type Stored = { subject?: string; lecture?: string; file?: string; page?: number; due?: number; reps?: number };

const KEY = "medquest.flashcards.v1";
const norm = (s: string) => s.replace(/^[^\p{L}\p{N}(]+/u, "").trim().toLowerCase();
export function readReviews(storage: Pick<Storage, "getItem">): Stored[] {
  try { const raw = JSON.parse(storage.getItem(KEY) ?? "[]"); return Array.isArray(raw) ? raw.filter(c => c && typeof c === "object") : []; } catch { return []; }
}
/** A card belongs to a lecture when its lecture name matches the title, or it was made from this book inside the lecture's pages. */
export function reviewOf(cards: Stored[], fileName: string, t: { title: string; from: number; to: number }, now = Date.now()): Review {
  const mine = cards.filter(c => (c.lecture && norm(c.lecture) === norm(t.title)) || (c.file === fileName && typeof c.page === "number" && c.page >= t.from && c.page <= t.to));
  const due = mine.filter(c => (c.due ?? 0) <= now).length, first = mine[0];
  return { state: !mine.length ? "none" : due ? "due" : "done", total: mine.length, due, subject: first?.subject ?? "", lecture: first?.lecture || t.title };
}
/** Where the Review button sends the student: Practice › Flashcards, on this lecture's deck. */
export const REVIEW_FOCUS = "medquest.flashcards.open";
