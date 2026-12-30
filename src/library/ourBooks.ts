import { deleteFile, listFiles } from "../tutor/readerStore";

/** Books MEDQUEST gives every student: questions only, never the PDF (owner's rule). Each is a file of the site
 *  (public/library/<slug>.json, made by scripts/medquest-book.cjs), so it uses no Supabase space or traffic.
 *  Their topics are in medquestTopics.ts. The id never changes: it ties a student's edits and highlights to the book on every device. */
export type OurBook = { slug: string; id: string; name: string; cover: [title: string, small: string]; subject: string; wine?: boolean };
const made = Date.UTC(2026, 11, 30);
const nahda = "End Obs & Gyn: All Questions for Nahda", expected = "توقعات MEDQUEST على الـ End نسا من أسئلة السنين السابقة";
export const ourBooks: OurBook[] = [
  { slug: "end-obs-gyn", id: `${nahda}.pdf:3518855:${made}`, name: nahda, cover: ["End Obs & Gyn", "All questions"], subject: "Obs & Gyn" },
  { slug: "expected-obs-gyn", id: `${expected}.pdf:1253517:${made}`, name: expected, cover: ["Expected Questions", "End Obs & Gyn"], subject: "Obs & Gyn · Expected", wine: true },
];

/** The saved PDFs, after removing any of ours: for a short while on 2026-12-30 a download kept the PDF too. The questions stay. */
export async function studentFiles() {
  const files = await listFiles(), ours = files.filter((f) => ourBooks.some((b) => b.id === f.id));
  for (const f of ours) await deleteFile(f.id);
  return files.filter((f) => !ours.includes(f));
}
