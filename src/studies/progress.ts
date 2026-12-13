// My Studies: lecture progress from book topics and read pages. Pure, so it runs in node tests.
import type { Book, BookTopic } from "../bookTopics"; // types only: node tests import this file directly

export type Status = "new" | "started" | "done";
export type Lecture = BookTopic & { pages: number; read: number; status: Status; next: number };

/** Every lecture of a book with its read pages, status and the first page still unread. */
export function lectures(book: Book | null): Lecture[] {
  return (book?.topics ?? []).map(t => {
    const pages = t.to - t.from + 1, read = book!.read.filter(p => p >= t.from && p <= t.to).length;
    let next = t.from;
    while (next <= t.to && book!.read.includes(next)) next++;
    return { ...t, pages, read, status: read >= pages ? "done" : read ? "started" : "new", next: next > t.to ? t.from : next };
  });
}

export const percent = (read: number, pages: number) => (pages ? Math.round((100 * read) / pages) : 0);

/** Where the student stopped: the book's lecture at that page and its place in the book. */
export function resume(book: Book | null, page: number) {
  const all = lectures(book), at = all.find(t => page >= t.from && page <= t.to);
  return { lecture: at, number: at ? all.indexOf(at) + 1 : 0, total: all.length };
}
