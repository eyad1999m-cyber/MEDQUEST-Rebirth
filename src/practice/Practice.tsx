import { useState } from "react";
import { BookCheck, Check, PenLine, Plus, RotateCcw, Target, Trash2, X } from "lucide-react";
import { addQuestion, MAX_CHOICES, MIN_CHOICES, newId, outline, readBank, removeQuestion, select, shuffle, type Question } from "./bank";
import "./practice.css";

type Tab = "solve" | "solved" | "add";
const tabs: [Tab, string, typeof Target][] = [["solve", "Solve questions", Target], ["solved", "Solved questions", BookCheck], ["add", "Add question", PenLine]];
const letter = (i: number) => String.fromCharCode(65 + i);

export default function Practice() {
  const [tab, setTab] = useState<Tab>("solve"),
    [bank, setBank] = useState(() => readBank(localStorage)),
    [subject, setSubject] = useState(""),
    [topic, setTopic] = useState("");
  const subjects = outline(bank),
    current = subjects.find(s => s.subject.toLowerCase() === subject.toLowerCase()) ?? subjects[0],
    chosen = current ? select(bank, current.subject, topic) : [];
  const refresh = () => setBank(readBank(localStorage));
  const stats: [number, string][] = [[bank.length, "Questions"], [subjects.reduce((n, s) => n + s.topics.length, 0), "Topics"], [subjects.length, "Subjects"]];

  return (
    <article className="practice">
      <section className="pr-hero">
        <span className="pr-emblem"><Target /></span>
        <div>
          <h2>Question practice</h2>
          <p>Train on your own question bank. Learning only: no XP or coins.</p>
        </div>
        <dl className="pr-stats">
          {stats.map(([n, label]) => <div key={label}><dt>{label}</dt><dd>{n}</dd></div>)}
        </dl>
      </section>
      <div className="pr-tabs" role="tablist">
        {tabs.map(([k, label, Icon]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}><Icon /> {label}</button>
        ))}
      </div>
      {tab !== "add" && (current ? (
        <div className="pr-pick">
          <label>Subject
            <select value={current.subject} onChange={e => { setSubject(e.target.value); setTopic(""); }}>
              {subjects.map(s => <option key={s.subject}>{s.subject}</option>)}
            </select>
          </label>
          <label>Topic
            <select value={topic} onChange={e => setTopic(e.target.value)}>
              <option value="">All topics ({select(bank, current.subject).length})</option>
              {current.topics.map(t => <option key={t.topic} value={t.topic}>{t.topic} ({t.count})</option>)}
            </select>
          </label>
        </div>
      ) : (
        <div className="pr-empty">
          <span className="pr-emblem"><BookCheck /></span>
          <p>No questions yet. Add your first question to start practising.</p>
          <button className="pr-main" onClick={() => setTab("add")}><Plus /> Add question</button>
        </div>
      ))}
      {tab === "solve" && chosen.length > 0 && <Solve key={current!.subject + "|" + topic} questions={chosen} />}
      {tab === "solved" && chosen.length > 0 && <Solved bank={bank} questions={chosen} changed={refresh} />}
      {tab === "add" && <QuestionForm bank={bank} saved={(s, t) => { refresh(); setSubject(s); setTopic(t); }} />}
    </article>
  );
}

function Solve({ questions }: { questions: Question[] }) {
  const [deck, setDeck] = useState(() => shuffle(questions)),
    [at, setAt] = useState(0),
    [picked, setPicked] = useState<number | null>(null),
    [score, setScore] = useState(0);
  const restart = () => { setDeck(shuffle(questions)); setAt(0); setPicked(null); setScore(0); };
  if (at >= deck.length)
    return (
      <section className="pr-card pr-done">
        <Ring value={score / deck.length} />
        <div>
          <h3>{score === deck.length ? "Perfect round!" : score / deck.length >= 0.7 ? "Great work" : "Keep going"}</h3>
          <p>{score} of {deck.length} correct</p>
          <button className="pr-main" onClick={restart}><RotateCcw /> Try again</button>
        </div>
      </section>
    );
  const q = deck[at];
  function pick(i: number) {
    if (picked !== null) return;
    setPicked(i);
    if (i === q.correct) setScore(s => s + 1);
  }
  return (
    <section className="pr-card">
      <div className="pr-head row">
        <span className="pr-tag">{q.topic}</span>
        <small>Question <b>{at + 1}</b> / {deck.length} · <b className="pr-ok">{score}</b> correct</small>
      </div>
      <div className="pr-bar"><i style={{ width: `${((at + (picked === null ? 0 : 1)) / deck.length) * 100}%` }} /></div>
      <h3 className="pr-stem">{q.stem}</h3>
      <ol className="pr-choices">
        {q.choices.map((c, i) => {
          const state = picked === null ? "" : i === q.correct ? "right" : i === picked ? "wrong" : "dim";
          return (
            <li key={i}>
              <button className={state} disabled={picked !== null} onClick={() => pick(i)}>
                <b>{letter(i)}</b><span>{c}</span>{state === "right" && <Check />}{state === "wrong" && <X />}
              </button>
            </li>
          );
        })}
      </ol>
      {picked !== null && (
        <>
          <div className={"pr-why " + (picked === q.correct ? "right" : "wrong")}>
            <b>{picked === q.correct ? "Correct!" : `Not quite. The answer is ${letter(q.correct)}.`}</b>
            {q.explanation && <p>{q.explanation}</p>}
          </div>
          <button className="pr-main" autoFocus onClick={() => { setAt(at + 1); setPicked(null); }}>
            {at + 1 < deck.length ? "Next question" : "See result"}
          </button>
        </>
      )}
    </section>
  );
}

function Solved({ bank, questions, changed }: { bank: Question[]; questions: Question[]; changed: () => void }) {
  const [editing, setEditing] = useState("");
  return (
    <ol className="pr-solved">
      {questions.map((q, n) => editing === q.id ? (
        <li key={q.id}><QuestionForm bank={bank} initial={q} saved={() => { setEditing(""); changed(); }} cancel={() => setEditing("")} /></li>
      ) : (
        <li key={q.id} className="pr-card">
          <div className="pr-head row">
            <span className="pr-tag">{n + 1} · {q.topic}</span>
            <span className="row">
              <button className="pr-icon" title="Edit question, key and explanation" onClick={() => setEditing(q.id)}><PenLine /></button>
              <button className="pr-icon danger" title="Delete question" onClick={() => { if (confirmDelete(q)) { removeQuestion(localStorage, q.id); changed(); } }}><Trash2 /></button>
            </span>
          </div>
          <h3 className="pr-stem">{q.stem}</h3>
          <ol className="pr-choices">
            {q.choices.map((c, i) => (
              <li key={i}><div className={i === q.correct ? "right" : "dim"}><b>{letter(i)}</b><span>{c}</span>{i === q.correct && <em>Key</em>}</div></li>
            ))}
          </ol>
          {q.explanation && <div className="pr-why"><p>{q.explanation}</p></div>}
        </li>
      ))}
    </ol>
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
  const subjects = outline(bank),
    topics = subjects.find(s => s.subject.toLowerCase() === subject.trim().toLowerCase())?.topics ?? [];
  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!addQuestion(localStorage, { id: initial?.id ?? newId(), subject, topic, stem, choices, correct, explanation }))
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
      <div className="row">
        <label>Subject
          <input list="pr-subjects" required maxLength={60} value={subject} placeholder="e.g. Cardiology" onChange={e => setSubject(e.target.value)} />
        </label>
        <label>Topic
          <input list="pr-topics" required maxLength={80} value={topic} placeholder="e.g. Heart Sounds" onChange={e => setTopic(e.target.value)} />
        </label>
        <datalist id="pr-subjects">{subjects.map(s => <option key={s.subject} value={s.subject} />)}</datalist>
        <datalist id="pr-topics">{topics.map(t => <option key={t.topic} value={t.topic} />)}</datalist>
      </div>
      <label>Question
        <textarea required rows={3} maxLength={2000} value={stem} onChange={e => setStem(e.target.value)} />
      </label>
      <fieldset>
        <legend>Choices: select the answer key</legend>
        {choices.map((c, i) => (
          <div key={i} className="pr-choice-edit row">
            <input type="radio" name={"pr-correct-" + (initial?.id ?? "new")} aria-label={`Choice ${letter(i)} is correct`} checked={correct === i} onChange={() => setCorrect(i)} />
            <b>{letter(i)}</b>
            <input required maxLength={300} value={c} aria-label={`Choice ${letter(i)}`} onChange={e => setChoice(i, e.target.value)} />
            {choices.length > MIN_CHOICES && <button type="button" className="pr-remove" title="Remove choice" onClick={() => drop(i)}><X /></button>}
          </div>
        ))}
        {choices.length < MAX_CHOICES && <button type="button" className="pr-link" onClick={() => setChoices([...choices, ""])}><Plus /> Add choice</button>}
      </fieldset>
      <label>Explanation / correction (optional, shown after answering)
        <textarea rows={2} maxLength={3000} value={explanation} onChange={e => setExplanation(e.target.value)} />
      </label>
      <div className="row pr-actions">
        <button className="pr-main">{initial ? "Save changes" : "Save question"}</button>
        {cancel && <button type="button" className="pr-ghost" onClick={cancel}>Cancel</button>}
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
