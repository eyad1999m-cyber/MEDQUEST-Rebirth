import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, Layers, Pin, CalendarDays, Check, GripVertical, Inbox, Play, Sparkles, Plus, RefreshCw, SlidersHorizontal, Trash2, X } from "lucide-react";
import { indexEntries, readBook, readPageSeen, readPageTimes, topicsFromOutline, type Book } from "../bookTopics";
import { markGone } from "../cloud/syncGone";
import { heardFromAccount } from "../others";
import { SYNC_EVENT } from "../cloud/studySync";
import { studentFiles } from "../library/ourBooks";
import { practise, questionsOnly, withQuestionBooks } from "../qbook/open";
import { readBank } from "../qbook/bank";
import { OPEN_BOOK, openBook as openInReader, readShelf, shelve, type Shelf } from "../library/shelf";
import { checkPdf, loadFile, saveFile } from "../tutor/readerStore";
import { pageCount, pagesLabel, pageWeights, topicRanges, topicWeight } from "./scanTopics";
import { bookPageTexts, matchTopics, parsePages, parseTopicList, readScanned, readTopics, type Found, type FoundTopic } from "./readTopics";
import { OPEN_CARDS, OPEN_CARDS_KEY, OPEN_DECK_KEY } from "../practice/reminders";
import { findDeck, readCards } from "../practice/cards";
import { FREE_DAILY, freeUsed } from "../tutor/aiAccount";
import { readSamples, type Sample } from "../focus/samples";
import {
  addDays, buildPlan, covered, daysBetween, MINUTES_PER_PAGE, newId, parseDay, readPlans, replan, studyDays, tickFromSessions, today, writePlans,
  PLAN_FOCUS, focused, learnedPace, measuredPace, parseReviewDays, REVIEW_AFTER, backlog, spreadBacklog, applyMoves, placeTopic, unplaced, moveTask, taskPages, autoSpreadPlans, alignReviews, placeNew, type Move, type Plan, type PlanFocus, type PlanTopic, type Task,
} from "./plan";
import { addReviews, reviewIdeas, topicReading, type Idea } from "./plan";
import { cleanTitle, markKey, readMarks } from "../studies/progress";
import { RatePick } from "../studies/RatePick";
import { trf } from "../hospital/words";
import { readRemind, writeRemind } from "../notify/plan";
import { bumpMax } from "../achievements/engine";
import "./planner.css";
import { tr } from "../i18n";

const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const kinds = { study: tr("Study"), review: tr("Review"), revision: tr("Revision") };
const sourceNote: Record<Found["source"], string> = {
  contents: "Topics read from the book's contents or index page. Untick or rename any before adding.",
  headings: "No contents page, so topics were read from the chapter headings on the pages. Check them before adding.",
  questions: "Chapters read from the question book; each is timed by its number of questions.",
  scanned: "This book is scanned (pictures of pages, no text).",
  ai: "Topics read by the AI from the pages. Check the names and pages before adding.",
  none: "No contents, index page or chapter headings found in this book. Paste its contents or add topics by hand below.",
};
const label = (d: string) => parseDay(d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
const hours = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60 ? (m % 60) + " min" : ""}` : `${m} min`).trim();
const reviewLabel = (d: number[]) => d.length ? `Each lecture is reviewed ${d.join(", ")} ${d.length === 1 && d[0] === 1 ? "day" : "days"} after it is studied` : "No reviews";
const bookName = (b: Book) => b.fileName.replace(/\.pdf$/i, "");

export default function Planner() {
  const [plans, setPlans] = useState(() => readPlans()),
    [openId, setOpenId] = useState(() => readPlans()[0]?.id ?? ""),
    [notice, setNotice] = useState(""),
    [editing, setEditing] = useState(false),
    [sessions, setSessions] = useState<Sample[]>([]);
  const plan = plans.find(p => p.id === openId);
  /** Says where new topics landed in the plan. */
  function told(p: Plan, ids: string[]) {
    const lines = ids.flatMap(id => {
      const t = p.topics.find(x => x.id === id), mine = p.tasks.filter(x => x.topicId === id && x.kind === "study").map(x => x.day).sort();
      return t && mine.length ? [trf("{topic} was put on {day}", { topic: t.title, day: label(mine[0]) + (mine.at(-1) !== mine[0] ? " – " + label(mine.at(-1)!) : "") })] : [];
    });
    if (lines.length) setNotice(lines.join(" · "));
  }
  function save(next: Plan[]) {
    setPlans(next);
    if (!writePlans(next)) setNotice("Could not save: this browser's storage is full or blocked.");
  }
  const update = (p: Plan) => save(plans.map(x => (x.id === p.id ? p : x)));
  // Focus Lab sessions finished on a planned topic tick that day's task.
  useEffect(() => {
    const sync = () => {
      let samples: Sample[] = [];
      try { samples = readSamples(localStorage); } catch { return; }
      setSessions(samples);
      const current = readPlans(), ticked = current.map(p => alignReviews(tickFromSessions(p, samples, readPageTimes), today())), heard = heardFromAccount(localStorage), next = (heard && autoSpreadPlans(ticked, samples, today(), readPageTimes)) || ticked;
      if (heard && next.some((p, i) => p !== current[i])) writePlans(next);
      setPlans(next);
    };
    sync();
    addEventListener("hashchange", sync);
    addEventListener("storage", sync);
    addEventListener(SYNC_EVENT, sync); // plans that came from the account
    return () => { removeEventListener("hashchange", sync); removeEventListener("storage", sync); removeEventListener(SYNC_EVENT, sync); };
  }, []);

  return (
    <article className="planner">
      <div className="pl-tabs" role="group" aria-label={tr("Exams")}>
        {plans.map(p => (
          <button key={p.id} aria-current={p.id === openId} onClick={() => { setOpenId(p.id); setEditing(false); }}>{p.exam}</button>
        ))}
        <button aria-current={!plan} onClick={() => { setOpenId(""); setEditing(false); }}><Plus /> {tr("New exam plan")}</button>
      </div>
      <p role="status" className="pl-notice">{notice}</p>
      {plan && editing ? (
        <Setup key={plan.id} initial={plan} repage={fix => update({ ...plan, topics: plan.topics.map(fix) })} create={p => { const ids = p.topics.filter(x => !plan.topics.some(o => o.id === x.id)).map(x => x.id), placed = placeNew(p, ids, today()); update(placed); told(placed, ids); setEditing(false); }} cancel={() => setEditing(false)} />
      ) : plan ? (
        <PlanView key={plan.id} plan={plan} sessions={sessions} update={update} told={told} edit={() => setEditing(true)}
          remove={() => { if (confirm(`Delete the plan for ${plan.exam}?`)) { markGone(localStorage, "plan", [plan.id]); save(plans.filter(p => p.id !== plan.id)); setOpenId(""); } }} />
      ) : (
        <Setup create={p => { save([...plans, p]); setOpenId(p.id); }} />
      )}
    </article>
  );
}

/** initial: the student is editing an existing plan (change the dates, hours or topics, add topics from a book); finished and placed tasks stay. */
function Setup({ create, initial, cancel, repage }: { create: (p: Plan) => void; initial?: Plan; cancel?: () => void; repage?: (fix: (t: PlanTopic) => PlanTopic) => void }) {
  const [exam, setExam] = useState(initial?.exam ?? ""),
    [examDate, setExamDate] = useState(initial?.examDate ?? ""),
    [start, setStart] = useState(initial?.start ?? today()),
    [daily, setDaily] = useState(String((initial?.dailyMinutes ?? 180) / 60)),
    [offDays, setOffDays] = useState<number[]>(initial?.offDays ?? [5]),
    [revision, setRevision] = useState(String(Math.round((initial?.revisionShare ?? 0.15) * 100))),
    [pace, setPace] = useState(String(initial?.pace ?? 1)),
    [reviewDays, setReviewDays] = useState((initial?.reviewAfter ?? REVIEW_AFTER).join(", ")),
    [perPage, setPerPage] = useState(String(MINUTES_PER_PAGE)),
    [topics, setTopics] = useState<PlanTopic[]>(initial?.topics ?? []),
    [books, setBooks] = useState<{ id: string; name: string; subject: string; shelf: Shelf }[]>([]),
    [kind, setKind] = useState<Shelf>("study"),
    [perQuestion, setPerQuestion] = useState("1.5"),
    [bookId, setBookId] = useState(""),
    [found, setFound] = useState<(FoundTopic & { on: boolean })[]>([]),
    [source, setSource] = useState<Found["source"] | "">(""),
    [query, setQuery] = useState(""),
    [editing, setEditing] = useState(-1),
    [scan, setScan] = useState({ pages: 0, which: "1-4", busy: false, note: "" }),
    [reading, setReading] = useState(""),
    [pasted, setPasted] = useState(""),
    [list, setList] = useState(""),
    [testNote, setTestNote] = useState(""),
    [listNote, setListNote] = useState(""),
    [lastPage, setLastPage] = useState(""),
    [title, setTitle] = useState(""),
    [minutes, setMinutes] = useState("60"),
    [error, setError] = useState("");
  // Every book saved in this browser (Library, Professor AI or here), with its Library subject.
  const refreshBooks = () => studentFiles().then(withQuestionBooks).then(fs => {
    const shelf = readShelf(localStorage);
    const all = fs.map(f => ({ id: f.id, name: f.name.replace(/\.pdf$/i, ""), subject: shelf[f.id]?.subject ?? tr("Unsorted"), shelf: shelf[f.id]?.shelf ?? tr("study") }));
    setBooks(all);
    // The book picker starts on the student's study book: the one this plan already uses, else the newest in the Library.
    if (!autoPicked.current && !bookId) {
      const study = all.filter(b => b.shelf === "study"), mine = study.find(b => topics.some(t => t.fileId === b.id)) ?? study[study.length - 1];
      autoPicked.current = true;
      if (mine) void choose(mine.id);
    }
  }, () => setBooks([]));
  const autoPicked = useRef(false);
  useEffect(() => { refreshBooks(); }, []);
  /** Picks a book and reads its topics: contents or index, then chapter headings; question books by their chapters' questions. */
  async function choose(id: string, as: Shelf = kind) {
    setBookId(id); setFound([]); setSource(""); setReading("");
    if (!id) return;
    setReading("Reading the book's topics…");
    try {
      // A MEDQUEST book is here as questions only: its topics come from them, not from a PDF.
      const f = await loadFile(id) ?? (readBank()[id] && { id, name: id, bytes: new ArrayBuffer(0) });
      if (!f) throw new Error("missing");
      const r = await readTopics(f, as, books.find(b => b.id === id)?.subject ?? (exam.trim() || "Unsorted"));
      setFound(r.topics.map(t => ({ ...t, on: r.topics.length <= 8 }))); setQuery(""); setSource(r.source); setReading("");
      setScan({ pages: r.pages ?? 0, which: "1-4", busy: false, note: "" });
    } catch { setReading("This book could not be read as a PDF."); }
  }
  async function upload(f: File) {
    if (f.type && f.type !== "application/pdf") return setReading("Choose a PDF file.");
    try { await checkPdf(f); } catch (e) { return setReading((e as Error).message); }
    try {
      const saved = await saveFile(f);
      if (!readShelf(localStorage)[saved.id]) shelve(localStorage, [saved.id], { subject: exam.trim() || "Unsorted", shelf: kind });
      await refreshBooks();
      await choose(saved.id, kind);
    } catch { setReading("The browser refused to save this book (storage full or blocked)."); }
  }
  const mpp = Math.max(0.5, +perPage || MINUTES_PER_PAGE);
  const fromPages = (from: number, to: number) => Math.round((to - from + 1) * mpp);
  const add = (t: PlanTopic[]) => { setTopics([...topics, ...t]); setError(""); };
  const entries = indexEntries(pasted);
  const shelfBooks = books.filter(b => b.shelf === kind);

  const mpq = Math.max(0.25, +perQuestion || 1.5);
  /** A scanned book: pictures of a few pages go to the free AI, which reads the contents or chapter titles. */
  async function readWithAi() {
    const pages = parsePages(scan.which, scan.pages);
    if (!pages.length) return setScan({ ...scan, note: `Write page numbers between 1 and ${scan.pages}, e.g. 1-4.` });
    setScan({ ...scan, busy: true, note: "Reading the pages with AI…" });
    try {
      const f = await loadFile(bookId);
      const topics = f && await readScanned(f, pages);
      if (topics === null) return setScan({ ...scan, busy: false, note: "The AI is not available here. Sign in on the live site, or paste the contents below." });
      if (!topics?.length) return setScan({ ...scan, busy: false, note: "The AI found no chapters on those pages. Try the contents pages, or add topics by hand." });
      setFound(topics.map(t => ({ ...t, on: topics.length <= 8 }))); setQuery(""); setSource("ai"); setScan({ ...scan, busy: false, note: "" });
    } catch (e) {
      const m = e instanceof Error ? e.message : "";
      setScan({ ...scan, busy: false, note: /401|sign/i.test(m) ? tr("Sign in to use the free AI.") : m || "The AI could not read these pages." });
    }
  }
  const picked = found.filter(t => t.on && t.title.trim());
  const anchor = useRef<number | null>(null), shift = useRef(false), brush = useRef<boolean | null>(null), guard = useRef(false);
  // Press on a row and drag over others: they all take the state the first row changed to (tick, or untick when it started ticked).
  useEffect(() => { const up = () => { brush.current = null; setTimeout(() => { guard.current = false; }, 50); }; window.addEventListener("pointerup", up); return () => window.removeEventListener("pointerup", up); }, []);
  function addBook() {
    const have = new Set(topics.filter(t => t.fileId === bookId).map(t => t.title.toLowerCase()));
    add(picked.filter(t => !have.has(t.title.trim().toLowerCase())).map(t => ({
      id: newId("P-"), title: t.title.trim(), fileId: bookId, ref: t.ref, from: t.from, to: t.to, ...(t.ranges ? { ranges: t.ranges } : {}),
      minutes: t.questions ? Math.max(1, Math.round(t.questions * mpq)) : t.from && t.to ? Math.round(pageCount(t) * mpp) : 60,
    })));
  }
  /** The student's own list of topics (copied from anywhere): look each one up in the chosen book, tick the ones found with their pages here. */
  async function findList() {
    const topics0 = topics;
    const wanted = parseTopicList(list);
    if (!bookId) return setListNote(tr("Choose a book above first."));
    if (!wanted.length) return setListNote(tr("Write or paste your topics first, one per line."));
    setListNote(tr("Reading your book…"));
    try {
      const f = await loadFile(bookId), book = f && await bookPageTexts(f);
      if (!book) return setListNote(tr("Could not read this book."));
      const texts = book.texts;
      if (book.scanned && !wanted.every(t => t.ranges)) return setListNote(tr("This book has no text to search (scanned). Use Read with AI, add topics by hand, or give each topic a PDF (53-59) line."));
      const topics = matchTopics(wanted, texts), hit = topics.filter(t => t.from), miss = topics.filter(t => !t.from);
      // A topic already in the plan (same title, or the same L-number) takes the pages of the pasted list; its tasks and minutes stay.
      const code = (s: string) => /^\s*L\s*(\d+)\b/i.exec(s)?.[1];
      const same = (a: { title: string; fileId?: string }, b: { title: string }) => a.fileId === bookId && (a.title.trim().toLowerCase() === b.title.trim().toLowerCase() || (!!code(a.title) && code(a.title) === code(b.title)));
      const planned = (t: { title: string }) => topics0.some(c => same(c, t));
      const weights = pageWeights(texts); // dense pages take longer, light ones less
      const fixed = hit.filter(planned);
      const repaged = (c: PlanTopic) => { const t = fixed.find(x => same(c, x)); return t ? { ...c, from: t.from, to: t.to, ranges: t.ranges } : c; };
      if (fixed.length) { setTopics(cur => cur.map(repaged)); repage?.(repaged); }
      add(hit.filter(t => !planned(t)).map(t => ({
        id: newId("P-"), title: t.title.trim(), fileId: bookId, from: t.from, to: t.to, ...(t.ranges ? { ranges: t.ranges } : {}), minutes: Math.max(1, Math.round(pageCount(t) * mpp * topicWeight(t, weights))),
      })));
      setList(miss.map(t => t.title).join("\n"));
      const added = hit.length - fixed.length;
      setListNote(hit.length
        ? [added && tr("Added {n} topics with their pages to the plan below. Time follows how dense their pages are.").replace("{n}", String(added)), fixed.length && tr("Pages updated for {n} topics already in the plan.").replace("{n}", String(fixed.length))].filter(Boolean).join(" ")
        : tr("None of these topics were found in this book."));
    } catch { setListNote(tr("Could not read this book.")); }
  }
  function addPasted() {
    const last = Math.max(+lastPage || 0, ...entries.map(e => e.page));
    add(topicsFromOutline(entries, last).map(t => ({ id: newId("P-"), title: t.title, minutes: fromPages(t.from, t.to), from: t.from, to: t.to })));
    setPasted("");
  }
  function submit(mode: Plan["mode"]) {
    const dailyMinutes = Math.round(+daily * 60);
    if (!exam.trim()) return setError("Write the exam name.");
    if (!examDate || examDate <= start) return setError("The exam date must be after the start date.");
    if (!(dailyMinutes >= 15 && dailyMinutes <= 960)) return setError("Study time per day must be between 0.25 and 16 hours.");
    if (offDays.length === 7) return setError("Leave at least one study day in the week.");
    if (!topics.length) return setError("Add at least one topic.");
    if (initial) {
      const next: Plan = { ...initial, exam: exam.trim(), examDate, start, dailyMinutes, offDays, revisionShare: Math.min(0.5, Math.max(0, +revision / 100)), reviewAfter: parseReviewDays(reviewDays), pace: +pace, topics,
        tasks: initial.tasks.filter(t => topics.some(x => x.id === t.topicId)) };
      return create(initial.mode === "auto" ? { ...next, tasks: replan(next, today()).tasks } : next);
    }
    const base = { id: newId("PL-"), exam: exam.trim(), examDate, start, dailyMinutes, offDays, revisionShare: Math.min(0.5, Math.max(0, +revision / 100)), reviewAfter: parseReviewDays(reviewDays), pace: +pace, mode, topics };
    create({ ...base, tasks: mode === "auto" ? buildPlan(base).tasks : [] });
  }

  return (
    <form className="pl-setup" onSubmit={e => { e.preventDefault(); submit("auto"); }}>
      {initial && <p className="pl-editing">{tr("Editing your plan: add topics from a book or change the details. Finished and placed tasks stay.")}</p>}
      <section className="pl-card">
        <h2><CalendarDays /> {tr("Exam")}</h2>
        <label>{tr("Exam name")}<input required maxLength={80} value={exam} placeholder="e.g. Obstetrics final" onChange={e => setExam(e.target.value)} /></label>
        <div className="pl-row">
          <label>{tr("Start")}<input type="date" value={start} onChange={e => setStart(e.target.value)} /></label>
          <label>{tr("Exam date")}<input type="date" required min={start} value={examDate} onChange={e => setExamDate(e.target.value)} /></label>
        </div>
        <label>{tr("How fast do you study?")}
          <select value={pace} onChange={e => setPace(e.target.value)}>
            {![0.75, 1, 1.4].includes(+pace) && <option value={pace}>×{pace}</option>}<option value="0.75">{tr("Fast: less time per page")}</option><option value="1">{tr("Normal")}</option><option value="1.4">{tr("Slow: more time per page")}</option>
          </select>
          <small>{tr("The plan learns your real speed from the time you spend on each page in the reader, and offers to adjust.")}</small>
        </label>
        <div className="pl-speedtest">
          <b>{tr("Speed test")}</b>
          <small>{tr("Read 3 or more pages of your book the way you really study, then come back and press Check. The plan is built on your own minutes a page.")}</small>
          <div className="pl-row">
            <button type="button" disabled={!bookId || kind === "questions"} onClick={() => openInReader(bookId, Math.max(1, topics.find(t => t.fileId === bookId)?.from ?? 1))}>{tr("Start the test in the reader")}</button>
            <button type="button" disabled={!bookId} onClick={() => {
              const r = measuredPace(readPageTimes(bookId), mpp);
              if (!r) return setTestNote(tr("Not enough yet: read at least 3 pages for 30 seconds or more each."));
              setPace(String(r.pace)); bumpMax(localStorage, "plan.speed", 1);
              setTestNote(tr("You take about {m} min a page ({n} pages). Pace set to ×{p}.").replace("{m}", String(r.minutes)).replace("{n}", String(r.pages)).replace("{p}", String(r.pace)));
            }}>{tr("Check my result")}</button>
          </div>
          <small role="status">{bookId ? testNote : tr("Choose a book in Content first.")}</small>
        </div>
        <div className="pl-row">
          <label>{tr("Hours per day")}<input type="number" min="0.25" max="16" step="0.25" value={daily} onChange={e => setDaily(e.target.value)} /></label>
          <label>{tr("Revision before exam (%)")}<input type="number" min="0" max="50" step="5" value={revision} onChange={e => setRevision(e.target.value)} /></label>
        </div>
        <label>{tr("Review each lecture after (days)")}
          <input value={reviewDays} placeholder="e.g. 3, or 1, 3, 7" onChange={e => setReviewDays(e.target.value)} />
          <small>{reviewLabel(parseReviewDays(reviewDays))}. A review is only planned when that day has time left.</small>
        </label>
        <fieldset className="pl-days">
          <legend>{tr("Days off")}</legend>
          {weekdays.map((d, i) => (
            <label key={d}><input type="checkbox" checked={offDays.includes(i)} onChange={e => setOffDays(e.target.checked ? [...offDays, i] : offDays.filter(x => x !== i))} />{d}</label>
          ))}
        </fieldset>
      </section>

      <section className="pl-card">
        <h2>{tr("Content")}</h2>
        <div className="pl-kinds" role="radiogroup" aria-label={tr("Kind of book")}>
          {(["study", "questions"] as const).map(k => (
            <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => { setKind(k); choose("", k); }}>{k === "study" ? "Study book" : "Question book"}</button>
          ))}
        </div>
        {kind === "study"
          ? <label>{tr("Minutes per page")}<input type="number" min="0.5" max="30" step="0.5" value={perPage} onChange={e => setPerPage(e.target.value)} /></label>
          : <label>{tr("Minutes per question")}<input type="number" min="0.25" max="30" step="0.25" value={perQuestion} onChange={e => setPerQuestion(e.target.value)} /></label>}
        <details open>
          <summary>{kind === "study" ? "From a study book in your Library" : "From a question book in your Library"}</summary>
          <div className="pl-row">
            <select aria-label={tr("Book")} value={bookId} onChange={e => choose(e.target.value)}>
              <option value="">{shelfBooks.length ? "Choose a book" : `No ${kind === "study" ? "study" : "question"} books yet`}</option>
              {shelfBooks.map(b => <option key={b.id} value={b.id}>{b.subject} · {b.name}</option>)}
            </select>
          </div>
          <label className="pl-upload">Or add a new {kind === "study" ? "study" : "question"} book (PDF)<input type="file" accept="application/pdf,.pdf" onChange={e => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} /></label>
          <small role="status">{reading || (bookId && source ? sourceNote[source] : tr("Books added here also show in the Library and Professor AI."))}</small>
          {source === "scanned" && (
            <div className="pl-scan">
              <b>{tr("Read this scanned book with AI")}</b>
              <small>Pictures of up to 4 pages go to the free AI, which reads the contents page or the chapter titles on them. It uses 1 of your {FREE_DAILY} free AI requests today ({Math.max(0, FREE_DAILY - freeUsed())} left).</small>
              <div className="pl-row">
                <label>Pages to read (of {scan.pages})<input value={scan.which} placeholder="e.g. 1-4" onChange={e => setScan({ ...scan, which: e.target.value })} /></label>
                <button type="button" className="pl-primary" disabled={scan.busy} onClick={readWithAi}><Sparkles /> {tr("Read with AI")}</button>
              </div>
              {scan.note && <small role="alert">{scan.note}</small>}
            </div>
          )}
          {!!found.length && (() => {
            const q = query.trim().toLowerCase(), shown = found.map((t, i) => ({ t, i })).filter(({ t }) => !q || t.title.toLowerCase().includes(q));
            const setMany = (ids: number[], on: boolean) => setFound(found.map((x, j) => (ids.includes(j) ? { ...x, on } : x)));
            // Shift-click ticks (or unticks) everything between the last click and this one, among the rows shown.
            const toggle = (i: number, on: boolean) => {
              const a = shift.current && anchor.current !== null ? Math.min(anchor.current, i) : i, z = shift.current && anchor.current !== null ? Math.max(anchor.current, i) : i;
              setMany(shown.map(x => x.i).filter(j => j >= a && j <= z), on); anchor.current = i;
            };
            return (
              <div className="pl-found">
                <div className="pl-found-head">
                  <b>{picked.length} {tr("selected of")} {found.length}</b>
                  <button type="button" className="pl-primary" disabled={!picked.length} onClick={addBook}>{tr("Add topics")} ({picked.length})</button>
                </div>
                <div className="pl-found-tools">
                  {found.length > 8 && <input type="search" aria-label={tr("Find a topic")} placeholder={tr("Find a topic")} value={query} onChange={e => setQuery(e.target.value)} />}
                  <button type="button" onClick={() => setMany(shown.map(x => x.i), true)}>{tr("All")}{q ? ` (${shown.length})` : ""}</button>
                  <button type="button" onClick={() => setMany(shown.map(x => x.i), false)}>{tr("None")}</button>
                </div>
                <small>{tr("On a tablet: hold the ⠿ handle and drag up or down to pick many topics.")} {tr("Click a topic to pick it")}{found.length > 8 ? " · " + tr("Shift-click to pick a range.") : ""} · {tr("Double-click a name to rename it.")}</small>
                <ol>
                  {shown.map(({ t, i }) => (
                    <li key={i} data-i={i} className={t.on ? "on" : "off"}
                      onPointerDown={e => { if (e.button !== 0 || (e.target as HTMLElement).tagName === "INPUT" && (e.target as HTMLInputElement).type !== "checkbox" && !(e.target as HTMLInputElement).readOnly) return; guard.current = true; shift.current = e.shiftKey; brush.current = !t.on; toggle(i, !t.on); }}
                      onPointerEnter={e => { if (brush.current !== null && e.buttons === 1 && found[i].on !== brush.current) { setMany([i], brush.current); anchor.current = i; } }}>
                      <span className="pl-grip" role="presentation" title={tr("Hold and drag down to pick many")}
                        onPointerDown={e => { e.stopPropagation(); guard.current = true; brush.current = !t.on; toggle(i, !t.on); }}
                        onPointerMove={e => { if (brush.current === null) return; const r = document.elementFromPoint(e.clientX, e.clientY)?.closest("li[data-i]"), j = r ? Number(r.getAttribute("data-i")) : -1; if (j >= 0 && found[j].on !== brush.current) setMany([j], brush.current); }}>⠿</span>
                      <input type="checkbox" aria-label={`${tr("Use")} ${t.title}`} checked={t.on} onChange={e => { if (guard.current) return; shift.current = false; toggle(i, e.target.checked); }} />
                      <input aria-label={tr("Topic name")} maxLength={120} value={t.title} readOnly={editing !== i} autoFocus={editing === i} title={tr("Double-click to rename")}
                        onDoubleClick={() => setEditing(i)} onBlur={() => setEditing(-1)} onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur(); }} onChange={e => setFound(found.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} />
                      <small>{t.questions ? `${t.questions} questions · ${hours(Math.round(t.questions * mpq))}` : t.from ? `p. ${pagesLabel(topicRanges(t))} · ${hours(Math.round(pageCount(t) * mpp))}` : ""}</small>
                    </li>
                  ))}
                  {!shown.length && <li className="off"><small>{tr("No topic matches.")}</small></li>}
                </ol>
              </div>
            );
          })()}
        </details>
        <details>
          <summary>{tr("Paste a table of contents")}</summary>
          <textarea rows={5} value={pasted} placeholder={"One line per topic, e.g.\nEctopic pregnancy ........ 9\nPreeclampsia ........ 21"} onChange={e => setPasted(e.target.value)} />
          <div className="pl-row">
            <label>{tr("Last page of the book")}<input type="number" min="1" value={lastPage} onChange={e => setLastPage(e.target.value)} /></label>
            <button type="button" disabled={!entries.length} onClick={addPasted}>{entries.length ? `Add ${entries.length} topics` : tr("Add topics")}</button>
          </div>
        </details>
        <details>
          <summary>{tr("Add a topic by hand")}</summary>
          <div className="pl-row">
            <input aria-label={tr("Topic")} maxLength={120} value={title} placeholder={tr("Topic or lecture")} onChange={e => setTitle(e.target.value)} />
            <input aria-label={tr("Minutes")} type="number" min="5" max="6000" value={minutes} onChange={e => setMinutes(e.target.value)} />
            <button type="button" disabled={!title.trim() || !(+minutes >= 5)} onClick={() => { add([{ id: newId("P-"), title: title.trim(), minutes: Math.round(+minutes) }]); setTitle(""); }}>{tr("Add")}</button>
          </div>
        </details>
        <ol className="pl-topics">
          {topics.map(t => (
            <li key={t.id}>
              <span>{t.title}{t.from ? <small> · p. {pagesLabel(topicRanges(t))}</small> : null}</span>
              <input aria-label={`Minutes for ${t.title}`} type="number" min="1" value={t.minutes}
                onChange={e => setTopics(topics.map(x => (x.id === t.id ? { ...x, minutes: Math.max(1, Math.round(+e.target.value || 1)) } : x)))} />
              <small>{tr("min")}</small>
              <button type="button" aria-label={`Remove ${t.title}`} onClick={() => setTopics(topics.filter(x => x.id !== t.id))}><X /></button>
            </li>
          ))}
        </ol>
        {!!topics.length && <small>{topics.length} topics · {hours(topics.reduce((a, t) => a + t.minutes, 0))} of study</small>}
      </section>

      <details className="pl-card pl-listcard" open>
        <summary><h2><BookOpen /> {tr("Your book's topics")}</h2></summary>
        <small>{tr("Write or paste the topics you need, one per line. Add a line PDF (53-59) under a topic to give its pages in your PDF; otherwise the site finds the topic inside your book above.")}</small>
        <textarea rows={6} value={list} placeholder={"Ectopic pregnancy\nPreeclampsia\nPlacenta previa"} onChange={e => setList(e.target.value)} aria-label={tr("Your book's topics")} />
        <div className="pl-row">
          <button type="button" className="pl-primary" disabled={!list.trim()} onClick={findList}>{tr("Find them in my book and add to the plan")}</button>
        </div>
        <p role="status" className="pl-hint">{listNote}</p>
      </details>

      <div className="pl-actions">
        <p role="alert">{error}</p>
        {initial ? <>
          <button type="button" onClick={cancel}>{tr("Cancel")}</button>
          <button type="submit" className="pl-primary">{initial.mode === "auto" ? tr("Save and replan from today") : tr("Save changes")}</button>
        </> : <>
          <button type="submit" className="pl-primary">{tr("Make the best plan for me")}</button>
          <button type="button" onClick={() => submit("manual")}>{tr("I'll build it myself")}</button>
        </>}
      </div>
    </form>
  );
}

function PlanView({ plan, sessions, update, told, remove, edit }: { plan: Plan; sessions: Sample[]; update: (p: Plan) => void; told: (p: Plan, ids: string[]) => void; remove: () => void; edit: () => void }) {
  const fx = focused(plan, sessions), focusTotal = Object.values(fx.byTopic).reduce((a, m) => a + m, 0);
  const studyTotal = plan.topics.reduce((a, t) => a + t.minutes, 0), span = Math.max(1, daysBetween(plan.start, plan.examDate));
  const now = today(), [dragging, setDragging] = useState(""), [dragTopic, setDragTopic] = useState(""), [over, setOver] = useState(""), [adding, setAdding] = useState(""), [newTopic, setNewTopic] = useState({ title: "", minutes: "60" }), [draft, setDraft] = useState({ topicId: plan.topics[0]?.id ?? "", minutes: "60" });
  const name = (id: string) => plan.topics.find(t => t.id === id)?.title ?? "Removed topic";
  const days = [...new Set([...studyDays(plan.start, plan.examDate, plan.offDays), ...plan.tasks.map(t => t.day)])].sort();
  const byDay = (d: string) => plan.tasks.filter(t => t.day === d);
  const missed = plan.tasks.filter(t => !t.done && t.day < now).length;
  const left = daysBetween(now, plan.examDate);
  const [remind, setRemind] = useState(readRemind);
  const bookTimes = Object.fromEntries(plan.topics.flatMap(t => t.fileId ? [[t.fileId, readPageTimes(t.fileId)]] : [])), speedBook = plan.topics.find(t => t.fileId);
  const mine = measuredPace(Object.fromEntries(Object.values(bookTimes).flatMap(o => Object.values(o)).map((v, i) => [i + 1, v])), 1), fit = learnedPace(plan, bookTimes, 3);
  const learned = plan.mode === "auto" ? learnedPace(plan, Object.fromEntries(plan.topics.flatMap(t => t.fileId ? [[t.fileId, readPageTimes(t.fileId)]] : []))) : null, cur = plan.pace ?? 1;
  const check = plan.mode === "auto" ? replan(plan, now) : null; // only for the "does it fit" warning
  // Moving a task or changing its time is the student's own decision: Replan keeps it (pinned).
  const setTask = (id: string, change: Partial<Task>) => { const { day, ...rest } = change; if (day !== undefined && !Object.keys(rest).length) return update(moveTask(plan, id, day)); update({ ...plan, tasks: plan.tasks.map(t => (t.id === id ? { ...t, ...change, ...("day" in change || "minutes" in change ? { pinned: true } : {}) } : t)).sort((a, b) => a.day.localeCompare(b.day)) }); };

  function start(t: Task) {
    const topic = plan.topics.find(x => x.id === t.topicId);
    const book = topic?.fileId ? readBook(topic.fileId) : null;
    const detail: PlanFocus = { subject: book ? bookName(book) : plan.exam, topic: name(t.topicId), minutes: t.minutes, fileId: topic?.fileId, ref: topic?.ref, pages: taskPages(plan, t) };
    window.dispatchEvent(new CustomEvent(PLAN_FOCUS, { detail }));
    location.hash = "#focus-lab";
  }
  const fileOf = (t: Task) => plan.topics.find(x => x.id === t.topicId)?.fileId;
  /** Study task: make cards for this lecture. Review task: study this lecture's cards, or open the lecture's pages when it has none. */
  function cards(t: Task) {
    const topic = plan.topics.find(x => x.id === t.topicId), subject = findDeck(localStorage, (topic?.fileId && readShelf(localStorage)[topic.fileId]?.subject) || plan.exam);
    const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
    if (t.kind === "review" && topic?.fileId && !readCards(localStorage).some(c => same(c.lecture, topic.title) && same(c.subject, subject))) return openBook(topic.fileId, topic.from);
    sessionStorage.setItem(OPEN_DECK_KEY, JSON.stringify({ subject, lecture: name(t.topicId), tab: t.kind === "study" ? "add" : "study" }));
    sessionStorage.setItem(OPEN_CARDS_KEY, "cards");
    window.dispatchEvent(new Event(OPEN_CARDS));
    location.hash = "#practice";
  }
  function openBook(id: string, page?: number) {
    if (questionsOnly(id) && practise(id)) return;
    window.dispatchEvent(new CustomEvent(OPEN_BOOK, { detail: page ? { id, page } : id }));
    location.hash = "#professor-ai";
  }
  function addTask(day: string) {
    if (!draft.topicId || !(+draft.minutes >= 1)) return;
    update({ ...plan, tasks: [...plan.tasks, { id: newId("K-"), topicId: draft.topicId, day, kind: "study" as const, minutes: Math.round(+draft.minutes), pinned: true }].sort((a, b) => a.day.localeCompare(b.day)) });
    setAdding("");
  }
  /** Touch and pen: the ⠿ handle follows the finger and the item drops on the day under it (a mouse uses the browser's own drag). */
  const touchDrag = (kind: "task" | "topic", id: string) => (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType === "mouse") return;
    e.preventDefault();
    const el = e.currentTarget, dayAt = (x: number, y: number) => { const d = document.elementFromPoint(x, y)?.closest<HTMLElement>(".pl-day")?.id.replace("pl-day-", ""); return d && d >= now ? d : ""; };
    let box: HTMLElement | null = el.parentElement;
    while (box && !(box.scrollHeight > box.clientHeight + 5 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
    const scroller: Element = box ?? document.scrollingElement ?? document.documentElement;
    try { el.setPointerCapture(e.pointerId); } catch { /* no active pointer: the listeners still get the events */ }
    if (kind === "task") setDragging(id); else setDragTopic(id);
    const move = (ev: PointerEvent) => { setOver(dayAt(ev.clientX, ev.clientY)); if (ev.clientY < 90) scroller.scrollBy(0, -16); else if (ev.clientY > innerHeight - 90) scroller.scrollBy(0, 16); };
    const stop = () => { el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", end); el.removeEventListener("pointercancel", cancel); setDragging(""); setDragTopic(""); setOver(""); };
    const cancel = () => stop();
    const end = (ev: PointerEvent) => {
      const d = dayAt(ev.clientX, ev.clientY);
      stop();
      if (!d) return;
      if (kind === "topic") update(placeTopic(plan, id, d));
      else if (plan.tasks.find(t => t.id === id)?.day !== d) setTask(id, { day: d });
    };
    el.addEventListener("pointermove", move); el.addEventListener("pointerup", end); el.addEventListener("pointercancel", cancel);
  };
  const row = (t: Task) => (
    <tr key={t.id} className={(t.done ? "done" : "") + (dragging === t.id ? " dragging" : "")} draggable
      onDragStart={e => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", t.id); setDragging(t.id); }} onDragEnd={() => { setDragging(""); setOver(""); }}>
      <td><span className="pl-grip" title={tr("Drag to another day")} aria-hidden="true" onPointerDown={touchDrag("task", t.id)}><GripVertical /></span><input type="checkbox" aria-label={`Done: ${name(t.topicId)}`} checked={!!t.done} onChange={e => setTask(t.id, { done: e.target.checked })} /></td>
      <td>{t.kind === "review" ? <button className="pl-kind pl-review pl-kind-link" title={tr("Open this lecture's flashcards, or its pages if it has none")} onClick={() => cards(t)}>{kinds[t.kind]}</button> : <b className={"pl-kind pl-" + t.kind}>{kinds[t.kind]}</b>}{(() => { const pg = taskPages(plan, t); return pg.length ? <button type="button" className="pl-pagechip" title={tr("Open the book at these pages")} onClick={() => fileOf(t) && openBook(fileOf(t)!, pg[0][0])}>p. {pagesLabel(pg)}</button> : null; })()}</td>
      <td className="pl-topic" title={name(t.topicId)}>{name(t.topicId)}{t.pinned && <Pin className="pl-pin" aria-label="Your change: Replan keeps it" />}</td>
      <td className="pl-min"><input type="number" min="1" max="960" aria-label={`Minutes for ${name(t.topicId)}`} value={t.minutes}
        onChange={e => { const m = Math.round(+e.target.value); if (m >= 1 && m <= 960) setTask(t.id, { minutes: m }); }} /><small>{tr("min")}</small></td>
      <td className="pl-acts">
        {fileOf(t) && <button title={tr("Open the book in Professor AI")} aria-label={`Open ${name(t.topicId)} in Professor AI`} onClick={() => openBook(fileOf(t)!, taskPages(plan, t)[0]?.[0] ?? plan.topics.find(x => x.id === t.topicId)?.from)}><BookOpen /></button>}
        {t.kind !== "revision" && <button title={t.kind === "study" ? "Make flashcards for this lecture" : "Review this lecture (its flashcards, or its pages if it has none)"} aria-label={`Flashcards for ${name(t.topicId)}`} onClick={() => cards(t)}><Layers /></button>}
        {!t.done && <button title={tr("Start in Focus Lab")} aria-label={`Start ${name(t.topicId)} in Focus Lab`} onClick={() => start(t)}><Play /></button>}
        <input type="date" aria-label={tr("Move to day")} value={t.day} min={plan.start} max={plan.examDate} onChange={e => e.target.value && setTask(t.id, { day: e.target.value })} />
        <button aria-label={`Delete task ${name(t.topicId)}`} onClick={() => update({ ...plan, tasks: plan.tasks.filter(x => x.id !== t.id) })}><Trash2 /></button>
      </td>
    </tr>
  );
  // A day is one collapsible row: today starts open, the rest show only their summary.
  const day = (d: string) => {
    const list = byDay(d), total = list.reduce((a, t) => a + t.minutes, 0), done = list.filter(t => t.done).length;
    return (
      <details key={d} id={"pl-day-" + d} className={"pl-day" + (d === now ? " today" : "") + (over === d ? " drop" : "")} open={d === now}
        onDragOver={e => { if ((dragging || dragTopic) && d >= now) { e.preventDefault(); setOver(d); } }} onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(""); }}
        onDrop={e => {
          e.preventDefault();
          if (dragTopic && d >= now) update(placeTopic(plan, dragTopic, d));
          else if (dragging && d >= now && plan.tasks.find(t => t.id === dragging)?.day !== d) setTask(dragging, { day: d });
          setDragging(""); setDragTopic(""); setOver("");
        }}>
        <summary>
          <b>{d === now ? "Today · " : ""}{label(d)}</b>
          <span className="pl-chips">{(Object.keys(kinds) as Task["kind"][]).map(k => {
            const n = list.filter(t => t.kind === k).length;
            return n ? <i key={k} className={"pl-kind pl-" + k}>{n} {kinds[k]}</i> : null;
          })}</span>
          <small>{list.length ? `${done}/${list.length} done · ` : ""}{hours(total)} / {hours(plan.dailyMinutes)}</small>
          <progress max={Math.max(1, list.length)} value={done} aria-label={`${label(d)} tasks done`} />
        </summary>
        {!!list.length && <table className="pl-table"><tbody>{list.map(row)}</tbody></table>}
        {adding === d ? (
          <div className="pl-row">
            <select aria-label={tr("Topic")} value={draft.topicId} onChange={e => setDraft({ ...draft, topicId: e.target.value })}>
              {plan.topics.map(t => <option key={t.id} value={t.id}>{t.title}</option>)}
            </select>
            <input aria-label={tr("Minutes")} type="number" min="1" value={draft.minutes} onChange={e => setDraft({ ...draft, minutes: e.target.value })} />
            <button onClick={() => addTask(d)}>{tr("Add")}</button>
          </div>
        ) : <button className="pl-add" onClick={() => setAdding(d)}><Plus /> {tr("Add a task")}</button>}
      </details>
    );
  };
  const showDay = (d: string) => {
    const el = document.getElementById("pl-day-" + d) as HTMLDetailsElement | null;
    if (el) { el.open = true; el.scrollIntoView({ behavior: "smooth", block: "center" }); }
  };

  return (
    <div className="pl-view">
      <section className="pl-card pl-head">
        <div className="pl-title"><small>{tr("Exam plan")}</small><h2>{plan.exam}</h2><span>{label(plan.examDate)} · {hours(plan.dailyMinutes)} a day</span></div>
        <Ring value={Math.max(0, left) / span} big={String(Math.max(0, left))} small={left === 1 ? "day left" : "days left"} tone="gold" />
        <Ring value={covered(plan)} big={Math.round(covered(plan) * 100) + "%"} small="tasks done" tone="cyan" />
        <Ring value={studyTotal ? focusTotal / studyTotal : 0} big={hours(focusTotal)} small="in Focus Lab" tone="mint" />
        <div className="pl-head-opts">
        <div className="pl-tiles">
        {speedBook && <div className="pl-review-days pl-speedtile">
          <b>{tr("Your reading speed")}</b>
          <small>{mine ? tr("You take about {m} min a page ({n} pages measured). The plan uses ×{p}.").replace("{m}", String(mine.minutes)).replace("{n}", String(mine.pages)).replace("{p}", String(plan.pace ?? 1)) : tr("Not measured yet. Read 3 pages in the reader (30 seconds or more each); the reader times every page.")}</small>
          <div className="pl-row">
            <button type="button" onClick={() => openInReader(speedBook.fileId!, speedBook.from)}>{tr("Start a test in the reader")}</button>
            {fit !== null && fit !== (plan.pace ?? 1) && <button type="button" onClick={() => { bumpMax(localStorage, "plan.speed", 1); const p = { ...plan, pace: fit }; update(plan.mode === "auto" ? { ...p, tasks: replan(p, now).tasks } : p); }}>{tr("Use my speed (×{p})").replace("{p}", String(fit))}</button>}
          </div>
        </div>}
        <label className="pl-review-days pl-auto">
          <span><input type="checkbox" checked={!!plan.autoSpread} onChange={e => update({ ...plan, autoSpread: e.target.checked })} /> {tr("Move unfinished tasks for me")}</span>
          <small>{tr("When a day ends with tasks left, the plan moves them into the coming days by itself and tells you in the bell. Off: press Spread it for me yourself.")}</small>
        </label>
        <label className="pl-review-days">{tr("Remind me at")}
          <input type="time" value={remind} onChange={e => { setRemind(e.target.value); writeRemind(e.target.value); if (e.target.value && typeof Notification !== "undefined" && Notification.permission === "default") void Notification.requestPermission(); }} />
          <small>{tr("Tells you about the day's tasks at this time. To get it with MEDQUEST closed, turn on notifications in Settings.")}</small>
        </label>
        <label className="pl-review-days">Hours a day (most)
          <input type="number" min="0.25" max="16" step="0.25" defaultValue={plan.dailyMinutes / 60}
            onBlur={e => { const m = Math.round(+e.target.value * 60); if (m >= 15 && m <= 960 && m !== plan.dailyMinutes) update({ ...plan, dailyMinutes: m }); else e.target.value = String(plan.dailyMinutes / 60); }} />
          <small>{plan.mode === "auto" ? "Replan to apply. The plan spreads the content evenly, this is only the ceiling." : "The most a day takes when you place a topic on it."}</small>
        </label>
        {plan.mode === "auto" && <label className="pl-review-days">Review after (days)
          <input defaultValue={(plan.reviewAfter ?? REVIEW_AFTER).join(", ")} placeholder={tr("none")}
            onBlur={e => { const n = parseReviewDays(e.target.value); e.target.value = n.join(", "); if (n.join() !== (plan.reviewAfter ?? REVIEW_AFTER).join()) update({ ...plan, reviewAfter: n }); }} />
          <small>{tr("Replan to apply")}</small>
        </label>}
        </div>
        <div className="pl-head-actions">
        <button onClick={edit} title={tr("Go back to the plan setup: change dates and hours, add topics from a book")}><SlidersHorizontal /> {tr("Edit plan setup")}</button>
        {(plan.mode === "auto" || !plan.tasks.length) && <button onClick={() => update({ ...plan, mode: "auto", tasks: replan(plan, now).tasks })}
          title={tr("Keep finished tasks and spread the rest from today")}><RefreshCw /> {plan.mode === "auto" ? "Replan from today" : "Fill the plan for me"}</button>}
        {plan.mode === "auto" && <button onClick={() => update({ ...plan, mode: "manual" })} title="Keep the days as they are, and place everything yourself from now on">Make it my own plan</button>}
        <button className="pl-delete" onClick={remove} aria-label={tr("Delete this plan")}><Trash2 /></button>
        </div>
        </div>
      </section>
      {learned !== null && Math.abs(learned / cur - 1) >= 0.15 && (
        <p className="pl-warn pl-learn" role="status">
          {learned > cur ? tr("You take longer than planned on your lectures.") : tr("You finish faster than planned.")}{" "}
          <button onClick={() => { const p = { ...plan, pace: learned }; update({ ...p, tasks: replan(p, now).tasks }); }}>{tr("Fit the plan to my real speed")}</button>
        </p>)}
      {!!check?.short && <p className="pl-warn" role="alert">The content does not fit before the revision days: {hours(check.short)} are left out. About {hours(check.need)} a day would fit it, or move the exam date or drop topics.</p>}
      {missed > 0 && <Backlog plan={plan} now={now} name={name} update={update} />}
      <ReviewIdeas ideas={reviewIdeas(plan, now, known(plan))} name={name} add={list => { const p = addReviews(plan, list, now), had = new Set(plan.tasks.map(t => t.id)); update(p); const first = p.tasks.find(t => !had.has(t.id)); if (first) setTimeout(() => showDay(first.day)); }} />
      {plan.mode === "manual" && !plan.tasks.length && <p className="pl-hint">Your own plan: drag a topic from Topics onto a day (or use Add a task on a day), or let MEDQUEST fill the plan.</p>}

      <div className="pl-grid">
        <div className="pl-agenda">
          {days.some(d => d < now) && <details className="pl-earlier"><summary>{tr("Earlier days")}</summary>{days.filter(d => d < now).map(day)}</details>}
          {days.filter(d => d >= now).map(day)}
          {!days.some(d => d >= now) && <p className="pl-hint">{tr("No study days left before the exam.")}</p>}
        </div>
        <Overview plan={plan} days={days} now={now} show={showDay} focusByDay={fx.byDay} />
        <section className="pl-card" aria-label={tr("Topics")}>
          <div className="pl-topics-head"><h3>{tr("Topics")}</h3>
            <button type="button" onClick={edit} title={tr("Go back to the plan setup: change dates and hours, add topics from a book")}><ArrowLeft /> {tr("Back to setup")}</button></div>
          <form className="pl-addtopic" onSubmit={e => {
            e.preventDefault();
            const m = Math.round(+newTopic.minutes), title = newTopic.title.trim();
            if (!title || !(m >= 5)) return;
            const id = newId("P-"), p = { ...plan, topics: [...plan.topics, { id, title, minutes: m }] };
            const placed = placeNew(plan.mode === "auto" ? { ...p, tasks: replan(p, now).tasks } : p, [id], now);
            update(placed); told(placed, [id]);
            setNewTopic({ title: "", minutes: newTopic.minutes });
          }}>
            <input aria-label={tr("Topic")} maxLength={120} value={newTopic.title} placeholder={tr("Forgot a topic? Add it")} onChange={e => setNewTopic({ ...newTopic, title: e.target.value })} />
            <input aria-label={tr("Minutes")} type="number" min="5" max="6000" value={newTopic.minutes} onChange={e => setNewTopic({ ...newTopic, minutes: e.target.value })} />
            <button type="submit" disabled={!newTopic.title.trim() || !(+newTopic.minutes >= 5)}><Plus /> {tr("Add")}</button>
          </form>
          {plan.topics.some(t => unplaced(plan, t.id)) && <p className="pl-hint">Drag a topic onto a day to place it there.</p>}
          <ul className="pl-progress">
            {plan.topics.map(t => {
              const book = t.fileId && t.from && t.to ? readBook(t.fileId) : null;
              const spent = fx.byTopic[t.id] ?? 0, rd = t.fileId ? topicReading(t, readPageTimes(t.fileId)) : null;
              return (
                <li key={t.id} className={unplaced(plan, t.id) ? "pl-drag-topic" : ""} draggable={!!unplaced(plan, t.id)}
                  onDragStart={e => { e.dataTransfer.effectAllowed = "copy"; e.dataTransfer.setData("text/plain", t.id); setDragTopic(t.id); }} onDragEnd={() => { setDragTopic(""); setOver(""); }}>
                  <span title={t.title}>{unplaced(plan, t.id) > 0 && <span className="pl-grip" title={tr("Drag to a day")} aria-hidden="true" onPointerDown={touchDrag("topic", t.id)}><GripVertical /></span>}{t.title}</span>
                  <progress max={t.minutes} value={Math.min(spent, t.minutes)} aria-label={`${t.title}: focus minutes of planned`} />
                  <button className="pl-delete" aria-label={`Remove topic ${t.title}`} title={tr("Remove this topic and its tasks")}
                    onClick={() => { if (confirm(`Remove "${t.title}" and its tasks from this plan?`)) update({ ...plan, topics: plan.topics.filter(x => x.id !== t.id), tasks: plan.tasks.filter(x => x.topicId !== t.id) }); }}><Trash2 /></button>
                  <small>{hours(spent)} focused of {hours(t.minutes)}{unplaced(plan, t.id) ? ` · ${hours(unplaced(plan, t.id))} not on a day yet` : ""}{book ? ` · ${book.read.filter(n => topicRanges(t).some(([x, y]) => n >= x && n <= y)).length}/${pageCount(t)} pages` : ""}{rd ? <><br />{tr("Reading history")}: {tr("{m} in the reader, {n} pages, {p} min a page").replace("{m}", hours(rd.minutes)).replace("{n}", String(rd.pages)).replace("{p}", String(rd.perPage))}</> : null}</small>
                  <RatePick id={rateKey(t)} title={t.title} changed={() => update({ ...plan })} />
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}

/** A lecture's mark key: shared with My Studies when it comes from a book's topics, its own otherwise. */
const rateKey = (t: PlanTopic) => (t.fileId && t.ref ? markKey(t.fileId, t.ref) : markKey("plan", t.id));
/** What the student said about each lecture, and when they last read a page of it or marked it. */
function known(plan: Plan) {
  const marks = readMarks(localStorage), books = Object.fromEntries(plan.topics.flatMap(t => (t.fileId ? [[t.fileId, readPageSeen(t.fileId)]] : [])));
  return Object.fromEntries(plan.topics.map(t => {
    const m = marks[rateKey(t)] ?? {}, seen = t.fileId ? topicRanges(t).flatMap(([a, b]) => Object.entries(books[t.fileId!]).filter(([n]) => +n >= a && +n <= b).map(([, ms]) => ms)) : [];
    return [t.id, { rate: m.rate, last: Math.max(0, m.rated ?? 0, m.studied ?? 0, m.mastered ?? 0, ...seen) || undefined }];
  }));
}
const whyText = (i: Idea) => (i.why === "hard" ? tr("You said it's hard") : i.why === "half" ? tr("You said so-so") : trf("Not opened for {n} days", { n: i.days }));
/** Lectures worth a review now. Nothing changes until the student adds one. */
function ReviewIdeas({ ideas, name, add }: { ideas: Idea[]; name: (id: string) => string; add: (list: Idea[]) => void }) {
  if (!ideas.length) return null;
  return (
    <section className="pl-card pl-ideas" aria-label={tr("Review these next")}>
      <div className="pl-bl-head">
        <span className="pl-bl-icon"><RefreshCw /></span>
        <div><h3>{tr("Review these next")}</h3><small>{tr("From your own rating and the lectures you left for long.")}</small></div>
        {ideas.length > 1 && <button className="pl-primary" onClick={() => add(ideas)}><Plus /> {tr("Add all to my plan")}</button>}
      </div>
      <ul>{ideas.map(i => (
        <li key={i.topicId}><span><b data-own>{cleanTitle(name(i.topicId))}</b><small className={"pl-why-" + i.why}>{whyText(i)}</small></span>
          <button onClick={() => add([i])} aria-label={trf("Add a review of {t}", { t: name(i.topicId) })}><Plus /> {tr("Add review")}</button></li>
      ))}</ul>
    </section>
  );
}

/** Unfinished tasks from past days. Move them by hand (all or part of the time), or let MEDQUEST propose a spread
 *  that never goes past the daily time; nothing changes until the student accepts. */
function Backlog({ plan, now, name, update }: { plan: Plan; now: string; name: (id: string) => string; update: (p: Plan) => void }) {
  const items = backlog(plan, now), total = items.reduce((a, t) => a + t.minutes, 0);
  const [form, setForm] = useState<Record<string, { day: string; minutes: string }>>({});
  const [offer, setOffer] = useState<{ moves: Move[]; left: number } | null>(null);
  const last = addDays(plan.examDate, -1);
  const get = (t: Task) => form[t.id] ?? { day: now, minutes: String(t.minutes) };
  const set = (t: Task, c: Partial<{ day: string; minutes: string }>) => setForm({ ...form, [t.id]: { ...get(t), ...c } });
  const load = (d: string) => plan.tasks.filter(t => t.day === d).reduce((a, t) => a + t.minutes, 0);
  function move(t: Task) {
    const f = get(t), m = Math.round(+f.minutes);
    if (!f.day || !(m >= 1)) return;
    update(applyMoves(plan, [{ taskId: t.id, day: f.day, minutes: Math.min(m, t.minutes) }]));
    setForm(({ [t.id]: _, ...rest }) => rest); setOffer(null);
  }
  const byDay = offer ? [...new Set(offer.moves.map(m => m.day))] : [];
  return (
    <section className="pl-card pl-backlog" aria-label={tr("Backlog")}>
      <div className="pl-bl-head">
        <span className="pl-bl-icon"><Inbox /></span>
        <div><h3>{tr("Backlog")}</h3><small>{items.length} unfinished {items.length === 1 ? "task" : "tasks"} from earlier days · {hours(total)}</small></div>
        {!offer && <button className="pl-primary" onClick={() => setOffer(spreadBacklog(plan, now))}><Sparkles /> {tr("Spread it for me")}</button>}
      </div>
      {offer && (
        <div className="pl-offer" role="region" aria-label={tr("Proposed spread")}>
          <b>Proposed spread · within your {hours(plan.dailyMinutes)} a day</b>
          {offer.moves.length ? byDay.map(d => (
            <div key={d} className="pl-offer-day"><span>{label(d)} <em>{hours(load(d))} → {hours(load(d) + offer.moves.filter(m => m.day === d).reduce((a, m) => a + m.minutes, 0))}</em></span>
              <ul>{offer.moves.filter(m => m.day === d).map((m, i) => { const t = items.find(x => x.id === m.taskId)!; return <li key={i}><i className={"pl-swatch pl-" + t.kind} />{name(t.topicId)}<em>{hours(m.minutes)}</em></li>; })}</ul></div>
          )) : <p>{tr("There is no free time left before the exam.")}</p>}
          {offer.left > 0 && <p className="pl-warn">{hours(offer.left)} do not fit without going past your daily time. Move them by hand below, or raise your hours a day.</p>}
          <div className="pl-offer-acts">
            {offer.moves.length > 0 && <button className="pl-primary" onClick={() => { update(applyMoves(plan, offer.moves)); setOffer(null); }}><Check /> {tr("Accept")}</button>}
            <button onClick={() => setOffer(null)}>{tr("I'll do it myself")}</button>
          </div>
        </div>
      )}
      <div className="pl-bl-list">
        {items.map(t => { const f = get(t); return (
          <div key={t.id} className="pl-bl-row">
            <b className={"pl-kind pl-" + t.kind}>{kinds[t.kind]}</b>
            <span className="pl-bl-topic" title={name(t.topicId)}><span>{name(t.topicId)}</span><small>from {label(t.day)} · {hours(t.minutes)} left</small></span>
            <span className="pl-bl-acts">
              <input type="date" aria-label={tr("Move to day")} value={f.day} min={now} max={last} onChange={e => set(t, { day: e.target.value })} />
              <span className="pl-bl-min"><input type="number" aria-label={tr("Minutes to move")} min={1} max={t.minutes} value={f.minutes} onChange={e => set(t, { minutes: e.target.value })} />{tr("min")}</span>
              {f.day && (() => { const after = load(f.day) + Math.min(+f.minutes || 0, t.minutes), over = after > plan.dailyMinutes; return (
                <span className={"pl-bl-load" + (over ? " over" : "")} title={tr("Time planned on that day after the move")}>{hours(after)} / {hours(plan.dailyMinutes)}{over ? " · over" : ""}</span>); })()}
              <button className="pl-bl-move" onClick={() => move(t)}>{tr("Move")}</button>
              <button aria-label={`Drop ${name(t.topicId)}`} title={tr("Drop it")} onClick={() => update({ ...plan, tasks: plan.tasks.filter(x => x.id !== t.id) })}><Trash2 /></button>
            </span>
          </div>
        ); })}
      </div>
      <p className="pl-hint">{tr("Move part of the minutes to split a task over several days.")}</p>
    </section>
  );
}

const PLOT = 160; // chart height in px
/** A progress ring with its figure in the middle. */
function Ring({ value, big, small, tone }: { value: number; big: string; small: string; tone: string }) {
  const r = 30, c = 2 * Math.PI * r, v = Math.min(1, Math.max(0, value));
  return (
    <div className={"pl-ring " + tone}>
      <svg viewBox="0 0 72 72" aria-hidden="true">
        <defs><linearGradient id={"pl-g-" + tone} x1="0" y1="0" x2="1" y2="1"><stop offset="0" className="a" /><stop offset="1" className="b" /></linearGradient></defs>
        <circle cx="36" cy="36" r={r} className="track" />
        <circle cx="36" cy="36" r={r} className="fill" stroke={`url(#pl-g-${tone})`} strokeDasharray={c} strokeDashoffset={c * (1 - v)} />
      </svg>
      <b>{big}</b><small>{small}</small>
    </div>
  );
}
/** The whole plan at a glance: totals, then one stacked column per day (study, review, revision) against the daily time. */
function Overview({ plan, days, now, show, focusByDay }: { plan: Plan; days: string[]; now: string; show: (d: string) => void; focusByDay: Record<string, number> }) {
  const sum = (f: (t: Task) => boolean) => plan.tasks.filter(f).reduce((a, t) => a + t.minutes, 0);
  const total = sum(() => true), done = sum(t => !!t.done);
  const top = Math.max(plan.dailyMinutes, ...days.map(d => Math.max(sum(t => t.day === d), focusByDay[d] ?? 0)), 1);
  const focusAll = Object.values(focusByDay).reduce((a, m) => a + m, 0);
  const order = Object.keys(kinds) as Task["kind"][];
  const [hover, setHover] = useState<{ d: string; x: number; y: number } | null>(null), box = useRef<HTMLElement>(null);
  // The day card sits on the section, beside the hovered column, so the scrolling chart cannot clip it.
  const hoverDay = (d: string, el: HTMLElement) => {
    const s = box.current!.getBoundingClientRect(), r = el.getBoundingClientRect(), w = 270;
    const right = r.right - s.left + 10, x = right + w < s.width - 8 ? right : r.left - s.left - w - 10;
    setHover({ d, x: Math.max(8, x), y: r.top - s.top - 6 });
  };
  const dayTip = () => {
    if (!hover) return null;
    const d = hover.d, list = plan.tasks.filter(t => t.day === d), all = list.reduce((a, t) => a + t.minutes, 0), spent = focusByDay[d] ?? 0;
    const met = all > 0 && spent >= all, pct = all ? Math.min(100, Math.round(spent / all * 100)) : 0;
    return (
              <div className={"pl-tip" + (met ? " met" : "")} aria-hidden="true" style={{ left: hover.x, top: hover.y }}>
                <b>{label(d)}</b>
                {all ? <><span><em>{tr("Focus Lab")}</em> {hours(spent)} <em>{tr("of")}</em> {hours(all)}</span>
                <span className="pl-tipbar"><i style={{ width: pct + "%" }} /></span></> : <span><em>Nothing planned{spent ? ` · ${hours(spent)} in Focus Lab` : ""}</em></span>}
                {order.map(k => { const m = list.filter(t => t.kind === k).reduce((a, t) => a + t.minutes, 0); return m ? <span key={k}><i className={"pl-swatch pl-" + k} />{kinds[k]} {hours(m)}</span> : null; })}
                {list.length > 0 && <span><em>{list.filter(t => t.done).length}/{list.length} tasks done</em></span>}
                {list.length > 0 && <ul className="pl-tiplist">{list.slice(0, 6).map(t => (
                  <li key={t.id} className={t.done ? "done" : ""}><i className={"pl-swatch pl-" + t.kind} /><span>{plan.topics.find(x => x.id === t.topicId)?.title ?? "Task"}</span><em>{t.done ? "✓" : hours(t.minutes)}</em></li>
                ))}{list.length > 6 && <li><em>+{list.length - 6} more</em></li>}</ul>}
                {met && <strong>{tr("✓ Day goal reached")}</strong>}
              </div>
    );
  };
  return (
    <section ref={box} className="pl-card pl-overview" aria-label={tr("Plan overview")}>
      {dayTip()}
      <h3>{tr("Plan at a glance")}</h3>
      <div className="pl-stats">
        <div><b>{hours(total)}</b><small>{tr("planned")}</small></div>
        <div><b>{hours(done)}</b><small>ticked done ({total ? Math.round(100 * done / total) : 0}%)</small></div>
        <div><b>{hours(focusAll)}</b><small><i className="pl-swatch pl-focus" />{tr("Focus Lab")}</small></div>
        {order.map(k => <div key={k}><b>{hours(sum(t => t.kind === k))}</b><small><i className={"pl-swatch pl-" + k} />{kinds[k]}</small></div>)}
      </div>
      <div className="pl-chart" role="img" aria-label={`Minutes planned per day, up to ${hours(plan.dailyMinutes)} a day`}>
        <span className="pl-limit" style={{ bottom: Math.round(PLOT * plan.dailyMinutes / top) }}><small>{hours(plan.dailyMinutes)}</small></span>
        {days.map(d => {
          const list = plan.tasks.filter(t => t.day === d), all = list.reduce((a, t) => a + t.minutes, 0);
          const spent = focusByDay[d] ?? 0;
          const tip = `${label(d)}: ${hours(all)} planned · ${hours(spent)} in Focus Lab` + order.map(k => { const m = list.filter(t => t.kind === k).reduce((a, t) => a + t.minutes, 0); return m ? ` · ${kinds[k]} ${hours(m)}` : ""; }).join("") + ` · ${list.filter(t => t.done).length}/${list.length} done`;
          const met = all > 0 && spent >= all;
          return (
            <button key={d} className={"pl-col" + (d === now ? " today" : "") + (d < now ? " past" : "") + (met ? " met" : "")} aria-label={tip} onClick={() => show(d)}
              onMouseEnter={e => hoverDay(d, e.currentTarget)} onFocus={e => hoverDay(d, e.currentTarget)} onMouseLeave={() => setHover(null)} onBlur={() => setHover(null)}>
              <span className="pl-pair"><span className="pl-stack">
                {order.map(k => {
                  const m = list.filter(t => t.kind === k).reduce((a, t) => a + t.minutes, 0);
                  return m ? <i key={k} className={"pl-" + k} style={{ height: Math.max(2, Math.round(PLOT * m / top)) }} /> : null;
                })}
              </span>
              <i className="pl-focusbar" style={{ height: spent ? Math.max(2, Math.round(PLOT * spent / top)) : 0 }} /></span>
              <small>{parseDay(d).getDate()}</small>
            </button>
          );
        })}
      </div>
      <p className="pl-legend">{order.map(k => <span key={k}><i className={"pl-swatch pl-" + k} />{kinds[k]}</span>)}<span><i className="pl-swatch pl-focus" />{tr("Focus Lab time")}</span><span><i className="pl-swatch pl-met" />{tr("Day goal reached")}</span><span><i className="pl-swatch pl-line" />{tr("Daily time")}</span> <small>{tr("Click a day to open it.")}</small></p>
    </section>
  );
}

/** Dashboard card: the nearest exam's rings and chart, or a prompt to start a plan. */
export function PlanCard() {
  const [plans] = useState(() => readPlans()), [sessions] = useState<Sample[]>(() => { try { return readSamples(localStorage); } catch { return []; } });
  const now = today(), plan = [...plans].sort((a, b) => a.examDate.localeCompare(b.examDate)).find(p => p.examDate >= now) ?? plans[0];
  const go = () => { location.hash = "#study-plan"; };
  if (!plan) return (
    <article className="planner pl-dash pl-empty">
      <span className="pl-dash-icon"><CalendarDays /></span>
      <div className="pl-dash-copy">
        <small className="pl-badge"><Sparkles /> {tr("Study Plan")}</small>
        <h2>{tr("Your exam deserves a plan")}</h2>
        <p>{tr("Add your exam date and your book's lectures, and MEDQUEST builds a day-by-day plan with reviews.")}</p>
        <ol className="pl-steps"><li><b>1</b> {tr("Exam date")}</li><li><b>2</b> {tr("Your lectures")}</li><li><b>3</b> {tr("Daily plan + reviews")}</li></ol>
      </div>
      <button className="pl-primary pl-cta" onClick={go}>{tr("Start your plan now")} <ArrowRight /></button>
    </article>
  );
  const fx = focused(plan, sessions), focusTotal = Object.values(fx.byTopic).reduce((a, m) => a + m, 0);
  const studyTotal = plan.topics.reduce((a, t) => a + t.minutes, 0), span = Math.max(1, daysBetween(plan.start, plan.examDate)), left = daysBetween(now, plan.examDate);
  const days = [...new Set([...studyDays(plan.start, plan.examDate, plan.offDays), ...plan.tasks.map(t => t.day)])].sort();
  const todays = plan.tasks.filter(t => t.day === now);
  const next = plan.tasks.filter(t => !t.done && t.day >= now).sort((a, b) => a.day.localeCompare(b.day))[0];
  const nextTopic = next && plan.topics.find(t => t.id === next.topicId);
  return (
    <article className="planner pl-dash">
      <div className="pl-card pl-head">
        <div className="pl-title"><small>{tr("Study plan")}</small><h2>{plan.exam}</h2>
          <span>{label(plan.examDate)} · today {todays.filter(t => t.done).length}/{todays.length} tasks</span>
          {next && nextTopic && <span className="pl-next"><Play /> Next{next.day === now ? "" : " · " + label(next.day)}: <b>{nextTopic.title}</b> <em>{next.minutes} min</em></span>}</div>
        <Ring value={Math.max(0, left) / span} big={String(Math.max(0, left))} small={left === 1 ? "day left" : "days left"} tone="gold" />
        <Ring value={covered(plan)} big={Math.round(covered(plan) * 100) + "%"} small="tasks done" tone="cyan" />
        <Ring value={studyTotal ? focusTotal / studyTotal : 0} big={hours(focusTotal)} small="in Focus Lab" tone="mint" />
        <button className="pl-primary pl-cta" onClick={go}>{tr("Open plan")} <ArrowRight /></button>
      </div>
      <Overview plan={plan} days={days} now={now} show={go} focusByDay={fx.byDay} />
    </article>
  );
}
