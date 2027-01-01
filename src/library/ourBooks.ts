import { readBank, saveQuestions } from "../qbook/bank";
import { deleteFile, listFiles } from "../tutor/readerStore";

/** Books MEDQUEST gives every student: questions only, never the PDF (owner's rule). Each is a file of the site
 *  (public/library/<slug>.<version>.json, made by scripts/medquest-book.cjs), so it uses no Supabase space or traffic.
 *  Their topics are in medquestTopics.ts. The id never changes: it ties a student's edits and highlights to the book on every device. */
export type OurBook = { slug: string; version: number; id: string; name: string; cover: [title: string, small: string]; subject: string; wine?: boolean };
const made = Date.UTC(2026, 11, 30);
const nahda = "End Obs & Gyn: All Questions for Nahda", expected = "توقعات MEDQUEST على الـ End نسا من أسئلة السنين السابقة";
export const ourBooks: OurBook[] = [
  { slug: "end-obs-gyn", version: 3, id: `${nahda}.pdf:3518855:${made}`, name: nahda, cover: ["End Obs & Gyn", "All questions"], subject: "Obs & Gyn" },
  { slug: "expected-obs-gyn", version: 3, id: `${expected}.pdf:1253517:${made}`, name: expected, cover: ["Expected Questions", "End Obs & Gyn"], subject: "Obs & Gyn · Expected", wine: true },
];

/** Fetches a book's questions and saves them on this device; false when there is no room. The version is in the file's name, so no cache can answer with an older edition. */
export async function fetchBook(b: OurBook, subject = b.subject) {
  return saveQuestions(b.id, subject, await (await fetch(`/library/${b.slug}.${b.version}.json`)).json(), b.version); // a page sent instead of the file is not JSON, so it throws
}
/** Brings the books already on this device to their newest edition. Offline or no room: the old one stays and the next visit tries again. */
export async function updateOurBooks() {
  const bank = readBank();
  for (const b of ourBooks) if (bank[b.id] && (bank[b.id].version ?? 1) < b.version) await fetchBook(b, bank[b.id].subject).catch(() => false);
}

/** The saved PDFs, after removing any of ours: for a short while on 2026-12-30 a download kept the PDF too. The questions stay. */
export async function studentFiles() {
  const files = await listFiles(), ours = files.filter((f) => ourBooks.some((b) => b.id === f.id));
  for (const f of ours) await deleteFile(f.id);
  return files.filter((f) => !ours.includes(f));
}
