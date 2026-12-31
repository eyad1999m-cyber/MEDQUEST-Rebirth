import { PRACTICE_BOOK } from "../navigation";
import type { FileInfo } from "../tutor/readerStore";
import { readShelf } from "../library/shelf";
import { readBank } from "./bank";

/** A question book's name from its id ("name.pdf:size:date"). */
export const bookName = (id: string) => id.replace(/(:\d+){1,2}$/, "").replace(/\.pdf$/i, "");
/** A question book whose questions were read: students get the questions, never its PDF (owner's rule). */
export const questionsOnly = (id: string) => readShelf(localStorage)[id]?.shelf === "questions" && !!readBank()[id]?.chapters.some((c) => c.questions.length);
/** Opens a question book's chapters in Practice; false when it has no questions on this device. */
export function practise(id: string) {
  if (!readBank()[id]?.chapters.some((c) => c.questions.length)) return false;
  sessionStorage.setItem(PRACTICE_BOOK, id);
  location.hash = "#practice";
  return true;
}
/** Saved PDFs plus the question books that are here as questions only. */
export const withQuestionBooks = (files: FileInfo[]): FileInfo[] => [...files, ...Object.keys(readBank()).filter((id) => !files.some((f) => f.id === id)).map((id) => ({ id, name: bookName(id), size: 0, added: 0 }))];
