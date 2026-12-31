import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, BookCheck, BookOpen, Check, ChevronDown, ChevronLeft, ChevronRight, Shuffle, Highlighter, Layers, PenLine, Plus, RotateCcw, Target, Trash2, X } from "lucide-react";
import { bookQuestions, isBook, addQuestion, MAX_CHOICES, MIN_CHOICES, marked, newId, outline, toggleHighlight, readBank, removeQuestion, select, shuffle, type Question } from "./bank";
import { useBrush } from "./brush";
import Flashcards from "./Flashcards";
import { QBANK_EVENT, readBank as readBooks } from "../qbook/bank";
import { bookName } from "../qbook/open";
import { OPEN_CARDS, OPEN_CARDS_KEY } from "./reminders";
import { PRACTICE_BOOK } from "../navigation";
import { trf } from "../hospital/words";
import MarkStrip from "../qbook/MarkStrip";
import type { Level } from "../qbook/parse";
import "./practice.css";
import { tr } from "../i18n";

type Tab = "solve" | "solved" | "add";
const tabs: [Tab, string, typeof Target][] = [["solve", "Solve questions", Target], ["solved", "Solved questions", BookCheck], ["add", "Add question", PenLine]];
const letter = (i: number) => String.fromCharCode(65 + i);

export default function Practice() {
  const [mode, setMode] = useState<"questions" | "cards">(() => (sessionStorage.getItem(OPEN_CARDS_KEY) === "cards" && !sessionStorage.getItem(PRACTICE_BOOK) ? "cards" : "questions")), // the bell opens the cards
    [tab, setTab] = useState<Tab>("solve"),
    [bank, setBank] = useState(() => readBank(localStorage)),
    [subject, setSubject] = useState(""),
    [topic, setTopic] = useState(""),
    [books, setBooks] = useState(() => readBooks()),
    [source, setSource] = useState(() => sessionStorage.getItem(PRACTICE_BOOK) ?? ""), // "" = my questions, else a question book's file id
    [picked, setPicked] = useState<number[]>([]), // the chapters being practised; none = all of them
    [ticked, setTicked] = useState<number[]>([]), // ticks in the open list; Start applies them, so the answers so far survive a look at the list
    [picking, setPicking] = useState(true), // the chapter list is open
    [changing, setChanging] = useState(false); // the list of books is open
  useEffect(() => {
    const load = () => setBooks(readBooks());
    window.addEventListener(QBANK_EVENT, load);
    return () => window.removeEventListener(QBANK_EVENT, load);
  }, []);
  useEffect(() => {
    const open = () => setMode("cards");
    window.addEventListener(OPEN_CARDS, open);
    sessionStorage.removeItem(OPEN_CARDS_KEY);
    sessionStorage.removeItem(PRACTICE_BOOK);
    return () => window.removeEventListener(OPEN_CARDS, open);
  }, []);
  const mine = bank.filter(q => !isBook(q.id)),
    subjects = outline(mine),
    current = subjects.find(s => s.subject.toLowerCase() === subject.toLowerCase()) ?? subjects[0],
    shelf = Object.entries(books).filter(([, b]) => b.chapters.some(c => c.questions.length)),
    book = source ? books[source] : undefined,
    bookChapters = book ? book.chapters.map(c => bookQuestions(source, book.subject, c, bank)) : [],
    inChapters = (list: number[]) => bookChapters.filter((_, i) => !list.length || list.includes(i)).flat(),
    listOpen = !!book && bookChapters.length > 1 && picking,
    chosen = book ? inChapters(picked) : current ? select(mine, current.subject, topic) : [];
  const refresh = () => setBank(readBank(localStorage));
  const tick = (i: number, on: boolean) => setTicked(t => on === t.includes(i) ? t : on ? [...t, i].sort((a, b) => a - b) : t.filter(x => x !== i));
  const brush = useBrush(i => ticked.includes(i), tick);
  const start = () => { setPicked(ticked); setPicking(false); scrollTo({ top: 0 }); };
  const stats: [number, string][] = book
    ? [[bookChapters.flat().length, "Questions"], [bookChapters.length, "Chapters"], [bookChapters.flat().filter(q => q.correct >= 0).length, "With key"]]
    : [[mine.length, "Questions"], [subjects.reduce((n, s) => n + s.topics.length, 0), "Topics"], [subjects.length, "Subjects"]];
  const pickSource = (id: string) => { setSource(id); setPicked([]); setTicked([]); setPicking(true); setChanging(false); if (id && tab === "add") setTab("solve"); };

  return (
    <article className="practice">
      <div className="pr-modes">
        <button aria-pressed={mode === "questions"} onClick={() => setMode("questions")}><Target /> {tr("Questions")}</button>
        <button aria-pressed={mode === "cards"} onClick={() => setMode("cards")}><Layers /> {tr("Flashcards")}</button>
      </div>
      {mode === "cards" ? <Flashcards /> : <>
      {/* An open book folds the page's top into one row, so the chapters are the first thing on a phone. */}
      {book ? (
        <button className="pr-fold" aria-expanded={changing} onClick={() => setChanging(!changing)}>
          <BookOpen /><span><b dir="auto">{bookName(source)}</b><small>{trf("{n} questions", { n: bookChapters.flat().length })}</small></span><em>{tr("Change")}</em><ChevronDown />
        </button>
      ) : (
        <section className="pr-hero">
          <span className="pr-emblem"><Target /></span>
          <div>
            <h2>{tr("Question practice")}</h2>
            <p>Your own questions, or a question book from the Library. Learning only: no XP or coins.</p>
          </div>
          <dl className="pr-stats">
            {stats.map(([n, label]) => <div key={label}><dt>{label}</dt><dd>{n}</dd></div>)}
          </dl>
        </section>
      )}
      {(!book || changing) && <div className="pr-sources" role="radiogroup" aria-label={tr("Questions from")}>
        <button role="radio" aria-checked={!source} onClick={() => pickSource("")}><PenLine /><span><b>{tr("My questions")}</b><small>{mine.length} added by you</small></span></button>
        {shelf.map(([id, b]) => (
          <button key={id} role="radio" aria-checked={source === id} onClick={() => pickSource(id)}>
            <BookOpen /><span><b dir="auto" title={bookName(id)}>{bookName(id)}</b><small>{b.subject} · {b.chapters.reduce((n, c) => n + c.questions.length, 0)} questions</small></span>
          </button>
        ))}
        {!shelf.length && <p className="pr-hint">Upload a question book in the Library (Question books) and it shows up here.</p>}
      </div>}
      {book && bookChapters.length > 1 && (
        <section className="pr-chapters">
          <button className="pr-fold" aria-expanded={listOpen} onClick={() => { setTicked(picked); setPicking(!picking); }}>
            <Layers /><span><b>{listOpen ? tr("Choose chapters") : !picked.length ? tr("All chapters") : picked.length > 1 ? trf("{n} chapters", { n: picked.length }) : book.chapters[picked[0]].title}</b><small>{listOpen ? tr("Drag over the boxes") : trf("{n} questions", { n: chosen.length })}</small></span><em>{tr(listOpen ? "Minimize" : "Chapters")}</em><ChevronDown />
          </button>
          {listOpen && <><ol onPointerDown={brush.onPointerDown}>
            <li><button role="checkbox" aria-checked={!ticked.length} onClick={() => setTicked([])}><i><Check /></i><b>{tr("All chapters")}</b><strong>{bookChapters.flat().length}</strong></button></li>
            {bookChapters.map((qs, i) => {
              const red = qs.filter(q => q.mark?.level === "red").length, yellow = qs.filter(q => q.mark?.level === "yellow").length;
              return qs.length > 0 && (
                <li key={i}><button role="checkbox" data-i={i} aria-checked={ticked.includes(i)} onClick={e => { if (!brush.handled(e)) tick(i, !ticked.includes(i)); }}>
                  <i><Check /></i><b>{book.chapters[i].title}</b>
                  {red > 0 && <span className="red" title={trf("{n} High yield", { n: red })}>{red}</span>}
                  {yellow > 0 && <span className="yellow" title={trf("{n} Repeated", { n: yellow })}>{yellow}</span>}
                  <strong>{qs.length}</strong>
                </button></li>
              );
            })}
          </ol>
          <div className="pr-start"><button className="pr-main" onClick={start}>{tr("Start")} · {trf("{n} questions", { n: inChapters(ticked).length })}</button></div></>}
        </section>
      )}
      {!listOpen && <div className="pr-tabs" role="tablist">
        {tabs.filter(([k]) => !book || k !== "add").map(([k, label, Icon]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}><Icon /> {label}</button>
        ))}
      </div>}
      {!book && tab !== "add" && (current ? (
        <div className="pr-pick">
          <label>{tr("Subject")}
            <select value={current.subject} onChange={e => { setSubject(e.target.value); setTopic(""); }}>
              {subjects.map(s => <option key={s.subject}>{s.subject}</option>)}
            </select>
          </label>
          <label>{tr("Topic")}
            <select value={topic} onChange={e => setTopic(e.target.value)}>
              <option value="">All topics ({select(bank, current.subject).length})</option>
              {current.topics.map(t => <option key={t.topic} value={t.topic}>{t.topic} ({t.count})</option>)}
            </select>
          </label>
        </div>
      ) : (
        <div className="pr-empty">
          <span className="pr-emblem"><BookCheck /></span>
          <p>{tr("No questions yet. Add your first question to start practising.")}</p>
          <button className="pr-main" onClick={() => setTab("add")}><Plus /> {tr("Add question")}</button>
        </div>
      ))}
      {/* Hidden, not removed, while the list is open: opening it must not lose the answers so far. */}
      <div style={{ display: listOpen ? "none" : "contents" }}>
        {tab === "solve" && chosen.length > 0 && <Solve key={book ? source + "|" + picked : current!.subject + "|" + topic} questions={chosen} changed={refresh} />}
        {tab === "solved" && chosen.length > 0 && <Solved bank={bank} questions={chosen} changed={refresh} />}
      </div>
      {tab === "add" && <QuestionForm bank={bank} saved={(s, t) => { refresh(); setSubject(s); setTopic(t); }} />}
      </>}
    </article>
  );
}

function Solve({ questions, changed }: { questions: Question[]; changed: () => void }) {
  const [deck, setDeck] = useState(questions), // book order; Shuffle mixes it
    [at, setAt] = useState(0),
    [answers, setAnswers] = useState<Record<string, number>>({}), // question id -> picked choice
    [done, setDone] = useState(false);
  const restart = (order = deck) => { setDeck(order); setAt(0); setAnswers({}); setDone(false); };
  const graded = deck.filter(x => x.correct >= 0).length,
    score = deck.filter(x => x.correct >= 0 && answers[x.id] === x.correct).length;
  const bar = (
    <QuestionNav count={deck.length} current={at} go={i => { setAt(i); setDone(false); }}
      mark={i => deck[i].mark?.level}
      state={i => { const x = deck[i], a = answers[x.id]; return a === undefined ? "" : x.correct < 0 ? "seen" : a === x.correct ? "right" : "wrong"; }}
      extra={<button className="pr-ghost small" onClick={() => restart(shuffle(questions))}><Shuffle /> {tr("Shuffle")}</button>} />
  );
  if (done)
    return (<>{bar}{graded === 0 ? (
      <section className="pr-card pr-done">
        <div>
          <h3>{tr("Done")}</h3>
          <p>{tr("None of these questions has an answer key yet. Set keys with Edit in Solved questions.")}</p>
          <button className="pr-main" onClick={() => restart()}><RotateCcw /> {tr("Try again")}</button>
        </div>
      </section>
    ) : (
      <section className="pr-card pr-done">
        <Ring value={score / graded} />
        <div>
          <h3>{score === graded ? "Perfect round!" : score / graded >= 0.7 ? "Great work" : "Keep going"}</h3>
          <p>{score} of {graded} correct · {Object.keys(answers).length} of {deck.length} answered</p>
          <button className="pr-main" onClick={() => restart()}><RotateCcw /> {tr("Try again")}</button>
        </div>
      </section>
    )}</>);
  const q = questions.find(x => x.id === deck[at].id) ?? deck[at], // live copy, so new highlights show at once
    picked = answers[q.id] ?? null,
    answered = Object.keys(answers).length;
  return (<>
    {bar}
    <Highlightable as="section" q={q} changed={changed} off={picked === null}>
      <MarkStrip mark={q.mark} detail end={`${at + 1} / ${deck.length}`} />
      <div className="pr-head row">
        <span className="pr-tag">{q.topic}</span>
        <small>{!q.mark && <>{tr("Question")} <b>{at + 1}</b> / {deck.length} · </>}<b className="pr-ok">{score}</b> {tr("correct")}</small>
      </div>
      <div className="pr-bar"><i style={{ width: `${(answered / deck.length) * 100}%` }} /></div>
      <h3 className="pr-stem">{picked === null ? q.stem : <Marked text={q.stem} q={q} />}</h3>
      <ol className="pr-choices">
        {q.choices.map((c, i) => {
          const state = picked === null ? "" : i === q.correct ? "right" : i === picked ? "wrong" : "dim";
          return (
            <li key={i}>
              <button className={state} disabled={picked !== null} onClick={() => setAnswers({ ...answers, [q.id]: i })}>
                <b>{letter(i)}</b><span>{c}</span>{state === "right" && <Check />}{state === "wrong" && <X />}
              </button>
            </li>
          );
        })}
      </ol>
      {picked !== null && (
        <div className={"pr-why " + (q.correct < 0 ? "" : picked === q.correct ? "right" : "wrong")}>
          <b>{q.correct < 0 ? "No answer key for this question yet. Set it with Edit in Solved questions." : picked === q.correct ? "Correct!" : `Not quite. The answer is ${letter(q.correct)}.`}</b>
          {q.explanation && <p><Marked text={q.explanation} q={q} /></p>}
        </div>
      )}
      <div className="row pr-actions">
        <button className="pr-ghost" disabled={at === 0} onClick={() => setAt(at - 1)}><ChevronLeft /> {tr("Previous")}</button>
        {at + 1 < deck.length
          ? <button className="pr-main" autoFocus={picked !== null} onClick={() => setAt(at + 1)}>{picked === null ? "Skip" : "Next question"} <ChevronRight /></button>
          : <button className="pr-main" onClick={() => setDone(true)}>{tr("See result")}</button>}
        {at + 1 < deck.length && answered > 0 && <button className="pr-link" onClick={() => setDone(true)}>{tr("Finish now")}</button>}
      </div>
    </Highlightable>
  </>);
}

/** Sticky strip of question numbers: jump to any question, plus top / bottom of the page. */
function QuestionNav({ count, current, go, state, mark, extra }: { count: number; current?: number; go: (i: number) => void; state?: (i: number) => string; mark?: (i: number) => Level | undefined; extra?: React.ReactNode }) {
  const [n, setN] = useState("");
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => { // keep the current number in view without scrolling the page
    const el = strip.current, b = el?.querySelector<HTMLElement>("[aria-current]");
    if (el && b) el.scrollLeft = b.offsetLeft - el.offsetLeft - el.clientWidth / 2 + b.offsetWidth / 2;
  }, [current]);
  function jump(e: React.FormEvent) {
    e.preventDefault();
    const i = Math.round(+n) - 1;
    if (i >= 0 && i < count) { go(i); setN(""); }
  }
  return (
    <div className="pr-nav" role="navigation" aria-label={tr("Questions")}>
      <div className="pr-nav-strip" ref={strip}>
        {Array.from({ length: count }, (_, i) => (
          <button key={i} className={state?.(i) ?? ""} data-mark={mark?.(i)} aria-current={i === current || undefined} onClick={() => go(i)}>{i + 1}</button>
        ))}
      </div>
      <form className="row" onSubmit={jump}>
        <input type="number" min={1} max={count} value={n} placeholder={tr("Go to #")} aria-label={tr("Go to question number")} onChange={e => setN(e.target.value)} />
        <button className="pr-icon" title={tr("Top of page")} type="button" onClick={() => scrollTo({ top: 0, behavior: "smooth" })}><ArrowUp /></button>
        <button className="pr-icon" title={tr("Bottom of page")} type="button" onClick={() => scrollTo({ top: document.documentElement.scrollHeight, behavior: "smooth" })}><ArrowDown /></button>
        {extra}
      </form>
    </div>
  );
}

function Solved({ bank, questions, changed }: { bank: Question[]; questions: Question[]; changed: () => void }) {
  const [editing, setEditing] = useState("");
  const go = (i: number) => document.getElementById("pr-q-" + i)?.scrollIntoView({ behavior: "smooth", block: "start" });
  return (<>
    {questions.length > 1 && <QuestionNav count={questions.length} go={go} mark={i => questions[i].mark?.level} />}
    <ol className="pr-solved">
      {questions.map((q, n) => editing === q.id ? (
        <li key={q.id} id={"pr-q-" + n}><QuestionForm bank={bank} initial={q} saved={() => { setEditing(""); changed(); }} cancel={() => setEditing("")} /></li>
      ) : (
        <Highlightable key={q.id} id={"pr-q-" + n} as="li" q={q} changed={changed}>
          <MarkStrip mark={q.mark} detail end={`${n + 1} / ${questions.length}`} />
          <div className="pr-head row">
            <span className="row pr-tags"><span className="pr-tag">{n + 1} · {q.topic}</span>{q.correct < 0 && <span className="pr-tag nokey">{tr("No key yet")}</span>}</span>
            <span className="row">
              <button className="fc-edit" title={tr("Edit question, choices, answer key and explanation")} onClick={() => setEditing(q.id)}><PenLine /> {tr("Edit")}</button>
              {!isBook(q.id) && <button className="pr-icon danger" title={tr("Delete question")} onClick={() => { if (confirmDelete(q)) { removeQuestion(localStorage, q.id); changed(); } }}><Trash2 /></button>}
            </span>
          </div>
          <h3 className="pr-stem"><Marked text={q.stem} q={q} /></h3>
          <ol className="pr-choices">
            {q.choices.map((c, i) => (
              <li key={i}><div className={i === q.correct ? "right" : "dim"}><b>{letter(i)}</b><span>{c}</span>{i === q.correct && <em>{tr("Key")}</em>}</div></li>
            ))}
          </ol>
          {q.explanation && <div className="pr-why"><p><Marked text={q.explanation} q={q} /></p></div>}
        </Highlightable>
      ))}
    </ol>
  </>);
}
const Marked = ({ text, q }: { text: string; q: Question }) =>
  <>{marked(text, q.highlights).map((p, i) => (p.mark ? <mark key={i} className="pr-cue">{p.text}</mark> : p.text))}</>;

/** A question card where selected text in the question or explanation can be highlighted in yellow (Revenge Mode style). */
function Highlightable({ as: Tag, id, q, changed, off, children }: { as: "li" | "section"; id?: string; q: Question; changed: () => void; off?: boolean; children: React.ReactNode }) {
  const box = useRef<HTMLElement>(null),
    [pick, setPick] = useState<{ text: string; x: number; y: number } | null>(null);
  function check() {
    const sel = getSelection(), text = sel?.toString().trim() ?? "", el = box.current;
    const inText = (n: Node | null | undefined) => !!n && !!(n.nodeType === 1 ? n as Element : n.parentElement)?.closest(".pr-stem, .pr-why p");
    if (off || !el || !sel?.rangeCount || !text || !inText(sel.anchorNode) || !inText(sel.focusNode)) return setPick(null);
    const r = sel.getRangeAt(0).getBoundingClientRect(), b = el.getBoundingClientRect();
    setPick({ text, x: r.left + r.width / 2 - b.left, y: r.top - b.top });
  }
  function apply() {
    if (!pick) return;
    addQuestion(localStorage, { ...q, highlights: toggleHighlight(q.highlights, pick.text) });
    getSelection()?.removeAllRanges();
    setPick(null);
    changed();
  }
  const removing = !!pick && toggleHighlight(q.highlights, pick.text).length < q.highlights.length;
  return (
    <Tag ref={box as never} id={id} className={"pr-card" + (q.mark ? " marked " + q.mark.level : "")} onMouseUp={check} onKeyUp={check}>
      {children}
      {pick && (
        <button className="pr-hl-pop" style={{ left: pick.x, top: pick.y }} onMouseDown={e => e.preventDefault()} onClick={apply}>
          <Highlighter /> {removing ? tr("Remove highlight") : tr("Highlight")}
        </button>
      )}
    </Tag>
  );
}

// shortcut: native confirm dialog, swap for the app Modal if the owner wants a styled one.
const confirmDelete = (q: Question) => window.confirm(`Delete this question?\n\n${q.stem.slice(0, 120)}`);

type FormProps = { bank: Question[]; initial?: Question; saved: (subject: string, topic: string) => void; cancel?: () => void };
/** Adds a new question, or edits `initial` (keeps its id). */
function QuestionForm({ bank, initial, saved, cancel }: FormProps) {
  const [subject, setSubject] = useState(initial?.subject ?? bank.at(-1)?.subject ?? ""),
    [topic, setTopic] = useState(initial?.topic ?? bank.at(-1)?.topic ?? ""),
    [stem, setStem] = useState(initial?.stem ?? ""),
    [choices, setChoices] = useState(initial?.choices ?? ["", "", "", ""]),
    [correct, setCorrect] = useState(initial?.correct ?? 0),
    [explanation, setExplanation] = useState(initial?.explanation ?? ""),
    [notice, setNotice] = useState("");
  const subjects = outline(bank.filter(q => !isBook(q.id))),
    topics = subjects.find(s => s.subject.toLowerCase() === subject.trim().toLowerCase())?.topics ?? [];
  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!addQuestion(localStorage, { id: initial?.id ?? newId(), subject, topic, stem, choices, correct, explanation, highlights: initial?.highlights }))
      return setNotice("Could not save. Fill every field (explanation is optional), or the browser storage is full.");
    if (initial) return saved(subject.trim(), topic.trim());
    setStem(""); setChoices(choices.map(() => "")); setCorrect(0); setExplanation("");
    setNotice(`Saved to ${subject.trim()} › ${topic.trim()}. Add another, or go to Solve questions.`);
    saved(subject.trim(), topic.trim());
  }
  const setChoice = (i: number, v: string) => setChoices(choices.map((c, j) => (j === i ? v : c)));
  function drop(i: number) {
    setChoices(choices.filter((_, j) => j !== i));
    setCorrect(correct === i ? 0 : correct > i ? correct - 1 : correct);
  }
  return (
    <form className="pr-card pr-add" onSubmit={submit}>
      <h3 className="pr-form-title">{initial ? "Edit question" : "New question"}</h3>
      <div className="row" hidden={!!initial && isBook(initial.id)}>
        <label>{tr("Subject")}
          <input list="pr-subjects" required maxLength={60} value={subject} placeholder="e.g. Cardiology" onChange={e => setSubject(e.target.value)} />
        </label>
        <label>{tr("Topic")}
          <input list="pr-topics" required maxLength={80} value={topic} placeholder="e.g. Heart Sounds" onChange={e => setTopic(e.target.value)} />
        </label>
        <datalist id="pr-subjects">{subjects.map(s => <option key={s.subject} value={s.subject} />)}</datalist>
        <datalist id="pr-topics">{topics.map(t => <option key={t.topic} value={t.topic} />)}</datalist>
      </div>
      <label>{tr("Question")}
        <textarea required rows={3} maxLength={2000} value={stem} onChange={e => setStem(e.target.value)} />
      </label>
      <fieldset>
        <legend>{tr("Choices: select the answer key")}</legend>
        {choices.map((c, i) => (
          <div key={i} className="pr-choice-edit row">
            <input type="radio" required name={"pr-correct-" + (initial?.id ?? "new")} aria-label={`Choice ${letter(i)} is correct`} checked={correct === i} onChange={() => setCorrect(i)} />
            <b>{letter(i)}</b>
            <input required maxLength={300} value={c} aria-label={`Choice ${letter(i)}`} onChange={e => setChoice(i, e.target.value)} />
            {choices.length > MIN_CHOICES && <button type="button" className="pr-remove" title={tr("Remove choice")} onClick={() => drop(i)}><X /></button>}
          </div>
        ))}
        {choices.length < MAX_CHOICES && <button type="button" className="pr-link" onClick={() => setChoices([...choices, ""])}><Plus /> {tr("Add choice")}</button>}
      </fieldset>
      <label>{tr("Explanation / correction (optional, shown after answering)")}
        <textarea rows={2} maxLength={3000} value={explanation} onChange={e => setExplanation(e.target.value)} />
      </label>
      <div className="row pr-actions">
        <button className="pr-main">{initial ? "Save changes" : "Save question"}</button>
        {cancel && <button type="button" className="pr-ghost" onClick={cancel}>{tr("Cancel")}</button>}
      </div>
      <p role="status">{notice}</p>
    </form>
  );
}

function Ring({ value }: { value: number }) {
  const r = 52, c = 2 * Math.PI * r;
  return (
    <svg className="pr-ring" viewBox="0 0 120 120" role="img" aria-label={`${Math.round(value * 100)}% correct`}>
      <defs><linearGradient id="pr-ring-g" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#4be3ae" /><stop offset="1" stopColor="#38dfef" /></linearGradient></defs>
      <circle cx="60" cy="60" r={r} className="track" />
      <circle cx="60" cy="60" r={r} className="value" strokeDasharray={c} strokeDashoffset={c * (1 - value)} />
      <text x="60" y="67" textAnchor="middle">{Math.round(value * 100)}%</text>
    </svg>
  );
}
