import { useEffect, useRef, useState } from "react";
import { BookOpen, Download, FileQuestion, Network, Plus, Target, Trash2 } from "lucide-react";
import { listFiles, loadFile, saveFile, type FileInfo } from "../tutor/readerStore";
import { scanBook } from "../tutor/pdf";
import { dropQuestions, READER, readBank, scanQuestions, QBANK_EVENT, toRow } from "../qbook/bank";
import MedquestBooks from "./MedquestBooks";
import { bySubject, OPEN_BOOK, readShelf, shelve, unshelve, type Shelf } from "./shelf";
import "./library.css";
import { bump } from "../achievements/engine.ts";
import { tr } from "../i18n";
import { LIBRARY_SHELF, PRACTICE_BOOK } from "../navigation";

const shelves: [Shelf, string, typeof BookOpen][] = [["study", "Study books", BookOpen], ["questions", "Question books", FileQuestion]];
const size = (n: number) => n < 1048576 ? Math.max(1, Math.round(n / 1024)) + " KB" : (n / 1048576).toFixed(1) + " MB";

export default function Library() {
  const [shelf, setShelf] = useState<Shelf>(() => sessionStorage.getItem(LIBRARY_SHELF) === "questions" ? "questions" : "study"),
    [ours, setOurs] = useState(false), // the MEDQUEST Books tab
    [files, setFiles] = useState<FileInfo[]>([]),
    [entries, setEntries] = useState(() => readShelf(localStorage)),
    [subject, setSubject] = useState(""),
    [picked, setPicked] = useState<File[]>([]),
    [chosen, setChosen] = useState<string[]>([]), // files already saved in Professor AI
    [adding, setAdding] = useState(false),
    [notice, setNotice] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const refresh = () => { listFiles().then(setFiles, () => setFiles([])); setEntries(readShelf(localStorage)); };
  useEffect(refresh, []);
  useEffect(() => sessionStorage.removeItem(LIBRARY_SHELF), []);
  const [bank, setBank] = useState(() => readBank());
  useEffect(() => { const on = () => { setBank(readBank()); refresh(); }; window.addEventListener(QBANK_EVENT, on); return () => window.removeEventListener(QBANK_EVENT, on); }, []);
  // Question books shelved before questions were read, whose reading failed, or read by an older parser: read them once now.
  const tried = useRef(new Set<string>());
  useEffect(() => {
    for (const f of files) if (entries[f.id]?.shelf === "questions" && bank[f.id]?.reader !== READER && !tried.current.has(f.id)) {
      tried.current.add(f.id);
      loadFile(f.id).then(x => x && scanQuestions(x.id, x.name, x.bytes, entries[f.id].subject)).catch(() => { /* not a readable PDF */ });
    }
  }, [files, entries, bank]);
  const groups = bySubject(files, entries, shelf),
    subjects = [...new Set(Object.values(entries).map(e => e.subject))].sort(),
    // A PDF opened in Professor AI lands on the study shelf, so question books must be pickable from there too.
    loose = files.filter(f => shelf === "questions" ? entries[f.id]?.shelf !== "questions" : !entries[f.id]),
    count = picked.length + chosen.length;

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!subject.trim() || !count) return;
    setAdding(true);
    const ids = [...chosen];
    let failed = 0;
    for (const f of picked) {
      if (f.type && f.type !== "application/pdf") { failed++; continue; }
      try { ids.push((await saveFile(f)).id); bump(localStorage, "lib.files"); } catch { failed++; }
    }
    shelve(localStorage, ids, { subject, shelf });
    // Read each book's topics now, so Study Plan and Focus Lab can use it before it is opened in Professor AI.
    // One new question book goes straight to its chapters in Practice, unless the student has moved to another page.
    for (const id of ids) loadFile(id).then((f): Promise<unknown> | undefined => f && (shelf === "questions" ? scanQuestions(f.id, f.name, f.bytes, subject.trim()).then(() => { if (ids.length === 1 && location.hash === "#library" && hasQuestions(id)) practise(id); }) : scanBook(f.id, f.name, f.bytes))).catch(() => { /* not a readable PDF: topics can be added in the reader */ });
    setAdding(false);
    setPicked([]);
    setChosen([]);
    if (input.current) input.current.value = "";
    setNotice(`${ids.length} ${ids.length === 1 ? "book" : "books"} added to ${subject.trim()}.` + (failed ? ` ${failed} could not be saved (PDF only, or the browser storage is full).` : ""));
    refresh();
  }
  function open(id: string) {
    window.dispatchEvent(new CustomEvent(OPEN_BOOK, { detail: id }));
    location.hash = "#professor-ai";
  }
  const hasQuestions = (id: string) => !!readBank()[id]?.chapters.some(c => c.questions.length);
  /** Opens a question book's chapters in Practice; a book whose questions could not be read opens as a PDF. */
  function practise(id: string) {
    if (!hasQuestions(id)) return open(id);
    sessionStorage.setItem(PRACTICE_BOOK, id);
    location.hash = "#practice";
  }

  return (
    <article className="library">
      <div className="lib-tabs" role="tablist">
        {shelves.map(([k, label, Icon]) => (
          <button key={k} role="tab" aria-selected={!ours && shelf === k} onClick={() => { setOurs(false); setShelf(k); setNotice(""); }}><Icon /> {label}</button>
        ))}
        <button role="tab" aria-selected={ours} onClick={() => setOurs(true)}><Download /> {tr("MEDQUEST Books")}</button>
      </div>
      {ours ? <MedquestBooks files={files} entries={entries} practise={practise} saved={refresh} /> : <>
      <form className="lib-add" onSubmit={add}>
        <h3><Plus /> Add {shelf === "study" ? "study" : "question"} books</h3>
        <label>{tr("Subject")}
          <input list="lib-subjects" required maxLength={60} value={subject} placeholder="e.g. Obstetrics" onChange={e => setSubject(e.target.value)} />
        </label>
        <datalist id="lib-subjects">{subjects.map(s => <option key={s}>{s}</option>)}</datalist>
        <label>{tr("PDF files")}
          <input ref={input} type="file" accept="application/pdf" multiple onChange={e => setPicked([...e.target.files ?? []])} />
        </label>
        {!!loose.length && <fieldset>
          <legend>{tr("Or books already opened in Professor AI")}</legend>
          {loose.map(f => (
            <label key={f.id} className="lib-pick">
              <input type="checkbox" checked={chosen.includes(f.id)}
                onChange={e => setChosen(e.target.checked ? [...chosen, f.id] : chosen.filter(id => id !== f.id))} />
              <span>{f.name.replace(/\.pdf$/i, "")}</span>
            </label>
          ))}
        </fieldset>}
        <button type="submit" disabled={adding || !subject.trim() || !count}>
          {adding ? "Adding…" : `Add ${count || ""} ${count === 1 ? "book" : "books"}`.replace("  ", " ")}
        </button>
        <p role="status">{notice}</p>
        <small>{tr("Books are saved in this browser only.")}</small>
      </form>
      <section className="lib-shelf" aria-label={shelf === "study" ? "Study books" : "Question books"}>
        {!groups.length && <p className="lib-empty">No {shelf === "study" ? "study" : "question"} books yet. Add PDFs under a subject name to start this shelf.</p>}
        {groups.map(g => (
          <details key={g.subject}>
            <summary><b>{g.subject}</b> <small>{g.files.length} {g.files.length === 1 ? "book" : "books"}</small></summary>
            <ul>
              {g.files.map(f => (
                <li key={f.id}>
                  <button className="lib-open" onClick={() => shelf === "questions" ? practise(f.id) : open(f.id)} title={tr(shelf === "questions" ? "Practice this book" : "Open in Professor AI")}>
                    {shelf === "questions" ? <Target /> : <BookOpen />} <span>{f.name.replace(/\.pdf$/i, "")}</span>
                  </button>
                  {shelf === "study" && <button className="lib-remove lib-map" aria-label={`Knowledge Map of ${f.name}`} title="Knowledge Map in My Studies"
                    onClick={() => { sessionStorage.setItem("medquest.studies.showmap", f.id); location.hash = "#my-studies"; }}><Network /></button>}
                  {shelf === "questions" && <button className="lib-remove lib-map" aria-label={`${tr("Open in Professor AI")}: ${f.name}`} title={tr("Open in Professor AI")} onClick={() => open(f.id)}><BookOpen /></button>}
                  <small>{size(f.size)}</small>
                  <button className="lib-remove" aria-label={`Remove ${f.name} from the library`} title={tr("Remove from the library (the file stays in Professor AI)")}
                    onClick={() => { unshelve(localStorage, f.id); dropQuestions(f.id); refresh(); }}><Trash2 /></button>
                  {shelf === "questions" && <Chapters list={bank[f.id]?.chapters} />}
                </li>
              ))}
            </ul>
          </details>
        ))}
      </section>
      </>}
    </article>
  );
}

// Book headings are often all caps ("GASTROENTEROLOGY AND HEPATOLOGY"): show them in title case.
const titled = (t: string) => (t === t.toUpperCase() ? t.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase()) : t);

/** Questions found in each chapter of a question book; "playable" ones have a known answer and 4+ choices. */
function Chapters({ list }: { list?: { title: string; questions: Parameters<typeof toRow>[0][] }[] }) {
  if (!list) return <p className="lib-chapters lib-note">{tr("Reading questions…")}</p>;
  const total = list.reduce((n, c) => n + c.questions.length, 0);
  if (!total) return <p className="lib-chapters lib-note">{tr("No numbered questions found in this book. Is it a study book?")}</p>;
  const playable = list.reduce((n, c) => n + c.questions.filter(q => toRow(q)).length, 0);
  return (
    <details className="lib-chapters">
      <summary>
        <span className="qb-stat"><b>{total}</b> {tr("questions")}</span>
        <span className="qb-stat"><b>{list.length}</b> {list.length === 1 ? "chapter" : "chapters"}</span>
        <span className="qb-stat"><b>{playable}</b> {tr("ready to play")}</span>
      </summary>
      <ol className="qb-grid">
        {list.map((c, i) => {
          const ready = c.questions.filter(q => toRow(q)).length, pct = Math.round((ready / Math.max(1, c.questions.length)) * 100);
          return (
            <li key={i} className="qb-card">
              <span className="qb-no">{String(i + 1).padStart(2, "0")}</span>
              <b title={c.title}>{titled(c.title)}</b>
              <span className="qb-count">{c.questions.length} questions</span>
              <span className="qb-bar" role="img" aria-label={`${ready} of ${c.questions.length} have an answer`}><i style={{ width: pct + "%" }} /></span>
              <small>{ready === c.questions.length ? "All answered" : `${ready} with an answer`}</small>
            </li>
          );
        })}
      </ol>
    </details>
  );
}
