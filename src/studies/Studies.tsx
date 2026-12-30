import { useEffect, useState } from "react";
import { BookOpen, ChevronRight, Orbit, CircleCheck, CirclePlay, Circle, ScanSearch, Star } from "lucide-react";
import { readBook, type Book } from "../bookTopics";
import { bySubject, openBook, readShelf } from "../library/shelf";
import { studentFiles } from "../library/ourBooks";
import { loadFile, readLayout, readState, type FileInfo } from "../tutor/readerStore";
import { scanBook } from "../tutor/pdf";
import { href } from "../navigation";
import { cleanTitle, lectures, markKey, percent, readMarks, resume, type Status } from "./progress";
import { readPlans } from "../planner/plan";
import KnowledgeMap from "./KnowledgeMap";
import { RatePick } from "./RatePick";
import Universe from "./Universe";
import "./studies.css";
import { tr } from "../i18n";
import { trf } from "../hospital/words";

const title = (name: string) => name.replace(/\.pdf$/i, "");
/** Set by the Library's Map button: the book whose Knowledge Map to show. */
export const SHOW_MAP = "medquest.studies.showmap";

/** Study books by subject, each with its topics and pages read, plus where the student stopped. */
export function useStudies() {
  const [files, setFiles] = useState<FileInfo[] | null>(null), [tick, setTick] = useState(0);
  useEffect(() => { studentFiles().then(setFiles, () => setFiles([])); }, [tick]);
  const shelf = readShelf(localStorage),
    subjects = bySubject(files ?? [], shelf, "study").map(g => ({ ...g, books: g.files.map(f => ({ file: f, book: readBook(f.id) })) })),
    lastId = readLayout().lastFile,
    last = files?.find(f => f.id === lastId);
  let stop = null;
  if (last) {
    const book = readBook(last.id), page = readState(last.id)?.page ?? 1;
    stop = { file: last, subject: shelf[last.id]?.subject, page, ...resume(book, page, readMarks(localStorage)) };
  }
  return { loading: !files, subjects, stop, refresh: () => setTick(t => t + 1) };
}

const icons: Record<Status, typeof Circle> = { new: Circle, started: CirclePlay, done: CircleCheck };
const labels: Record<Status, string> = { new: "Not started", started: "Viewed", done: "Studied" };

function Book({ file, book, refresh, open, map }: { file: FileInfo; book: Book | null; refresh: () => void; open: boolean; map: boolean }) {
  const [scanning, setScanning] = useState(false), [note, setNote] = useState(""), [galaxy, setGalaxy] = useState(map), [isOpen, setOpen] = useState(open);
  const list = lectures(book, readMarks(localStorage)), pages = list.reduce((n, l) => n + l.pages, 0), read = list.reduce((n, l) => n + l.read, 0);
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
    <details className="ms-book" open={isOpen} onToggle={e => setOpen(e.currentTarget.open)}>
      <summary className="ms-book-head">
        <ChevronRight className="ms-chev" />
        <BookOpen /> <b data-own>{title(file.name)}</b>
        {!!list.length && <small>{trf("{s} of {n} studied", { s: list.filter(l => l.studied).length, n: list.length })} · {percent(read, pages)}%</small>}
        {!!list.length && book && (
          <button className={"ms-galaxy-btn" + (galaxy ? " on" : "")} aria-pressed={galaxy}
            onClick={e => { e.preventDefault(); const next = !galaxy; setGalaxy(next); if (next) setOpen(true); }}>
            <Orbit /> {galaxy ? tr("Hide planets") : tr("Discover planets")}
          </button>
        )}
      </summary>
      <button className="ms-open" onClick={() => openBook(file.id)}>{tr("Open book in Professor AI")}</button>
      {galaxy && list.length && book ? <KnowledgeMap book={book} list={list} plans={readPlans()} changed={refresh} /> : null}
      {list.length ? (
        <details className="ms-lectures">
        <summary><ChevronRight className="ms-chev" /> {tr("Lectures")} <small>{list.length}</small></summary>
        <ol>
          {list.map(l => {
            const Icon = l.mastered ? Star : icons[l.status];
            return (
              <li key={l.id} className="ms-row">
                <button className={"ms-lecture " + l.status + (l.mastered ? " mastered" : "")} onClick={() => openBook(file.id, l.next)}
                  title={l.read >= l.pages ? trf("Open at page {n}", { n: l.next }) : trf("Continue at page {n}", { n: l.next })}>
                  <Icon aria-label={l.mastered ? tr("Mastered") : tr(labels[l.status])} />
                  <span data-own>{cleanTitle(l.title)}</span>
                  <progress value={l.read} max={l.pages} aria-label={trf("Pages read in {t}", { t: l.title })} />
                  <small>{trf("{r}/{n} p", { r: l.read, n: l.pages })}</small>
                </button>
                <RatePick id={markKey(file.id, l.id)} title={cleanTitle(l.title)} changed={refresh} />
              </li>
            );
          })}
        </ol>
        </details>
      ) : (
        <p className="ms-empty-book">
          {tr("No lectures for this book yet.")}{" "}
          <button onClick={scan} disabled={scanning}><ScanSearch /> {scanning ? tr("Reading the contents…") : tr("Read the contents")}</button>
          {note && <small role="status">{tr(note)}</small>}
        </p>
      )}
    </details>
  );
}

export default function Studies() {
  const { loading, subjects, stop, refresh } = useStudies();
  const [showMap] = useState(() => { const id = sessionStorage.getItem(SHOW_MAP); sessionStorage.removeItem(SHOW_MAP); return id; });
  useEffect(() => { if (!loading && showMap) document.getElementById("km-" + showMap)?.scrollIntoView({ behavior: "smooth", block: "start" }); }, [loading]);
  const galaxies = subjects.flatMap(s => s.books.flatMap(b => (b.book?.topics.length ? [{ id: b.file.id, name: title(b.file.name), subject: s.subject, book: b.book }] : [])));
  if (loading) return <p className="ms-empty">{tr("Loading your books…")}</p>;
  return (
    <article className="my-studies">
      {stop && (
        <section className="ms-resume">
          <small>{tr("Continue where you stopped")}{stop.subject ? ` · ${tr(stop.subject)}` : ""}</small>
          <h3 data-own>{stop.lecture ? cleanTitle(stop.lecture.title) : title(stop.file.name)}</h3>
          <p>{stop.lecture ? `${title(stop.file.name)} · ${trf("Lecture {n} of {t}", { n: stop.number, t: stop.total })} · ` : ""}{trf("Page {n}", { n: stop.page })}</p>
          {stop.lecture && <progress value={stop.lecture.read} max={stop.lecture.pages} aria-label={tr("Lecture pages read")} />}
          <button onClick={() => openBook(stop.file.id, stop.page)}><CirclePlay /> {tr("Continue")}</button>
        </section>
      )}
      {galaxies.length > 1 && <Universe galaxies={galaxies} refresh={refresh} />}
      {!subjects.length && (
        <p className="ms-empty">{tr("No study books yet. Add your books under a subject in the")} <a href={href("Library")}>{tr("Library")}</a>{tr(", and their lectures show up here.")}</p>
      )}
      {subjects.map(s => (
        <details key={s.subject} className="ms-subject" open>
          <summary><b>{s.subject}</b> <small>{s.books.length === 1 ? tr("1 book") : trf("{n} books", { n: s.books.length })}</small></summary>
          {s.books.map(b => <Book key={b.file.id} {...b} refresh={refresh} open={b.file.id === (showMap ?? stop?.file.id)} map={b.file.id === showMap} />)}
        </details>
      ))}
    </article>
  );
}
