import { listBooks } from "../bookTopics";
import { readShelf } from "../library/shelf";

/** Book titles and topic names for the student's profile (migration 0031). Files never leave the device. */
export const SHARE_BOOKS = "medquest.share.books.v1";
const cut = (s: string, n = 80) => s.trim().slice(0, n);
export function packBooks(storage: Storage) {
  const shelf = readShelf(storage);
  return listBooks(storage).slice(0, 40).map((b) => ({
    title: cut(b.fileName.replace(/\.pdf$/i, "")),
    ...(shelf[b.fileId] ? { subject: cut(shelf[b.fileId].subject, 60) } : {}),
    topics: b.topics.slice(0, 40).map((t) => cut(t.title)),
  }));
}
