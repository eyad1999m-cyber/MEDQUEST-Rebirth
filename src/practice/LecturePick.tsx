import { useState } from "react";
import { listBooks, readPageSeen, topicAt, type Book } from "../bookTopics";
import { tr } from "../i18n";

/** The lecture last open in a book, and when (0 = that book was never read). */
function lastIn(b: Book) {
  let title = "", at = 0;
  for (const [page, when] of Object.entries(readPageSeen(b.fileId))) {
    const t = when > at ? topicAt(b.topics, +page) : undefined;
    if (t) { title = t.title; at = when; }
  }
  return { title, at };
}
const books = () => listBooks().filter(b => b.topics.length);
/** The lecture the student studied last, in any book: what a new card starts with. */
export const lastLecture = () => books().map(lastIn).sort((a, b) => b.at - a.at)[0]?.title ?? "";

/** Book, then one of its lectures: no typing. "Another" (or no book with lectures) gives the plain box. */
export default function LecturePick({ value, set, list }: { value: string; set: (lecture: string) => void; list?: string }) {
  const [all] = useState(books);
  const [id, setId] = useState(() => all.filter(b => b.topics.some(t => t.title === value)).sort((a, b) => lastIn(b).at - lastIn(a).at)[0]?.fileId ?? "");
  const book = all.find(b => b.fileId === id);
  return (
    <>
      {all.length > 0 && (
        <label>{tr("Book")}
          <select value={id} onChange={e => { const b = all.find(x => x.fileId === e.target.value); setId(e.target.value); set(b ? lastIn(b).title || b.topics[0].title : ""); }}>
            {all.map(b => <option key={b.fileId} value={b.fileId}>{b.fileName.replace(/\.pdf$/i, "")}</option>)}
            <option value="">{tr("Another (type it)")}</option>
          </select>
        </label>
      )}
      <label>{tr("Lecture")}
        {book ? (
          <select value={value} onChange={e => set(e.target.value)}>
            <option value="">{tr("No lecture")}</option>
            {[...new Set(book.topics.map(t => t.title))].map(t => <option key={t} value={t}>{t}</option>)}
          </select>
        ) : <input list={list} value={value} onChange={e => set(e.target.value)} placeholder={tr("Which lecture is this card for?")} />}
      </label>
    </>
  );
}
