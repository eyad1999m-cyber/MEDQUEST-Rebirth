import { useEffect, useState } from "react";
import { BookOpen, ChevronRight, CircleCheck, CirclePlay, Circle, ScanSearch } from "lucide-react";
import { readBook, type Book } from "../bookTopics";
import { bySubject, openBook, readShelf } from "../library/shelf";
import { listFiles, loadFile, readLayout, readState, type FileInfo } from "../tutor/readerStore";
import { scanBook } from "../tutor/pdf";
import { href } from "../navigation";
import { lectures, percent, resume, type Status } from "./progress";
import "./studies.css";

const title = (name: string) => name.replace(/\.pdf$/i, "");

/** Study books by subject, each with its topics and pages read, plus where the student stopped. */
export function useStudies() {
  const [files, setFiles] = useState<FileInfo[] | null>(null), [tick, setTick] = useState(0);
  useEffect(() => { listFiles().then(setFiles, () => setFiles([])); }, [tick]);
  const shelf = readShelf(localStorage),
    subjects = bySubject(files ?? [], shelf, "study").map(g => ({ ...g, books: g.files.map(f => ({ file: f, book: readBook(f.id) })) })),
    lastId = readLayout().lastFile,
    last = files?.find(f => f.id === lastId);
  let stop = null;
  if (last) {
    const book = readBook(last.id), page = readState(last.id)?.page ?? 1;
    stop = { file: last, subject: shelf[last.id]?.subject, page, ...resume(book, page) };
  }
  return { loading: !files, subjects, stop, refresh: () => setTick(t => t + 1) };
}

const icons: Record<Status, typeof Circle> = { new: Circle, started: CirclePlay, done: CircleCheck };
const labels: Record<Status, string> = { new: "Not started", started: "In progress", done: "Finished" };

function Book({ file, book, refresh, open }: { file: FileInfo; book: Book | null; refresh: () => void; open: boolean }) {
  const [scanning, setScanning] = useState(false), [note, setNote] = useState("");
  const list = lectures(book), pages = list.reduce((n, l) => n + l.pages, 0), read = list.reduce((n, l) => n + l.read, 0);
  async function scan() {
    setScanning(true);
    try {
      const f = await loadFile(file.id);
      const b = f && await scanBook(f.id, f.name, f.bytes);
      if (!b?.topics.length) setNote("No contents found in this book. Add lectures in Professor AI's Book topics panel.");
    } catch { setNote("This PDF could not be read."); }
    setScanning(false);
    refresh();
  }
  return (
    <details className="ms-book" open={open}>
      <summary className="ms-book-head">
        <ChevronRight className="ms-chev" />
        <BookOpen /> <b>{title(file.name)}</b>
        {!!list.length && <small>{list.filter(l => l.status === "done").length}/{list.length} lectures · {percent(read, pages)}%</small>}
      </summary>
      <button className="ms-open" onClick={() => openBook(file.id)}>Open book in Professor AI</button>
      {list.length ? (
        <ol>
          {list.map(l => {
            const Icon = icons[l.status];
            return (
              <li key={l.id}>
                <button className={"ms-lecture " + l.status} onClick={() => openBook(file.id, l.next)}
                  title={l.status === "done" ? `Open at page ${l.next}` : `Continue at page ${l.next}`}>
                  <Icon aria-label={labels[l.status]} />
                  <span>{l.title}</span>
                  <progress value={l.read} max={l.pages} aria-label={`${l.title} pages read`} />
                  <small>{l.read}/{l.pages} p</small>
                </button>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="ms-empty-book">
          No lectures for this book yet.{" "}
          <button onClick={scan} disabled={scanning}><ScanSearch /> {scanning ? "Reading the contents…" : "Read the contents"}</button>
          {note && <small role="status">{note}</small>}
        </p>
      )}
    </details>
  );
}

export default function Studies() {
  const { loading, subjects, stop, refresh } = useStudies();
  if (loading) return <p className="ms-empty">Loading your books…</p>;
  return (
    <article className="my-studies">
      {stop && (
        <section className="ms-resume">
          <small>Continue where you stopped{stop.subject ? ` · ${stop.subject}` : ""}</small>
          <h3>{stop.lecture?.title ?? title(stop.file.name)}</h3>
          <p>{stop.lecture ? `${title(stop.file.name)} · Lecture ${stop.number} of ${stop.total} · ` : ""}Page {stop.page}</p>
          {stop.lecture && <progress value={stop.lecture.read} max={stop.lecture.pages} aria-label="Lecture pages read" />}
          <button onClick={() => openBook(stop.file.id, stop.page)}><CirclePlay /> Continue</button>
        </section>
      )}
      {!subjects.length && (
        <p className="ms-empty">No study books yet. Add your books under a subject in the <a href={href("Library")}>Library</a>, and their lectures show up here.</p>
      )}
      {subjects.map(s => (
        <details key={s.subject} className="ms-subject" open>
          <summary><b>{s.subject}</b> <small>{s.books.length} {s.books.length === 1 ? "book" : "books"}</small></summary>
          {s.books.map(b => <Book key={b.file.id} {...b} refresh={refresh} open={b.file.id === stop?.file.id} />)}
        </details>
      ))}
    </article>
  );
}
