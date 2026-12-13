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

  return (
    <article className="practice">
      <p className="pr-note">Practice is for learning only: no XP or coins.</p>
      <div className="pr-tabs" role="tablist">
        {tabs.map(([k, label, Icon]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}><Icon /> {label}</button>
        ))}
      </div>
      {tab !== "add" && (current ? (
        <div className="pr-pick row">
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
          <p>No questions yet. Add your first question to start practising.</p>
          <button className="pr-main" onClick={() => setTab("add")}><Plus /> Add question</button>
        </div>
      ))}
      {tab === "solve" && chosen.length > 0 && <Solve key={current!.subject + "|" + topic} questions={chosen} />}
      {tab === "solved" && chosen.length > 0 && <Solved questions={chosen} remove={id => { removeQuestion(localStorage, id); refresh(); }} />}
      {tab === "add" && <AddQuestion bank={bank} saved={(s, t) => { refresh(); setSubject(s); setTopic(t); }} />}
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
        <h3>Done</h3>
        <p className="pr-score">{score} / {deck.length} correct ({Math.round((score / deck.length) * 100)}%)</p>
        <button className="pr-main" onClick={restart}><RotateCcw /> Try again</button>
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
        <small>{q.topic}</small>
        <small>Question {at + 1} of {deck.length} · {score} correct</small>
      </div>
      <div className="pr-bar"><i style={{ width: `${(at / deck.length) * 100}%` }} /></div>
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
          <p className={"pr-verdict " + (picked === q.correct ? "right" : "wrong")}>
            {picked === q.correct ? "Correct!" : `Not quite. The answer is ${letter(q.correct)}.`}
          </p>
          {q.explanation && <p className="pr-why">{q.explanation}</p>}
          <button className="pr-main" autoFocus onClick={() => { setAt(at + 1); setPicked(null); }}>
            {at + 1 < deck.length ? "Next question" : "See result"}
          </button>
        </>
      )}
    </section>
  );
}

function Solved({ questions, remove }: { questions: Question[]; remove: (id: string) => void }) {
  return (
    <ol className="pr-solved">
      {questions.map((q, n) => (
        <li key={q.id} className="pr-card">
          <div className="pr-head row">
            <small>{n + 1}. {q.topic}</small>
            <button className="pr-remove" title="Delete question" onClick={() => confirmDelete(q) && remove(q.id)}><Trash2 /></button>
          </div>
          <h3 className="pr-stem">{q.stem}</h3>
          <ol className="pr-choices">
            {q.choices.map((c, i) => (
              <li key={i}><div className={i === q.correct ? "right" : "dim"}><b>{letter(i)}</b><span>{c}</span>{i === q.correct && <Check />}</div></li>
            ))}
          </ol>
          {q.explanation && <p className="pr-why">{q.explanation}</p>}
        </li>
      ))}
    </ol>
  );
}
// shortcut: native confirm dialog, swap for the app Modal if the owner wants a styled one.
const confirmDelete = (q: Question) => window.confirm(`Delete this question?\n\n${q.stem.slice(0, 120)}`);

function AddQuestion({ bank, saved }: { bank: Question[]; saved: (subject: string, topic: string) => void }) {
  const [subject, setSubject] = useState(bank.at(-1)?.subject ?? ""),
    [topic, setTopic] = useState(bank.at(-1)?.topic ?? ""),
    [stem, setStem] = useState(""),
    [choices, setChoices] = useState(["", "", "", ""]),
    [correct, setCorrect] = useState(0),
    [explanation, setExplanation] = useState(""),
    [notice, setNotice] = useState("");
  const subjects = outline(bank),
    topics = subjects.find(s => s.subject.toLowerCase() === subject.trim().toLowerCase())?.topics ?? [];
  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!addQuestion(localStorage, { id: newId(), subject, topic, stem, choices, correct, explanation }))
      return setNotice("Could not save. Fill every field (explanation is optional), or the browser storage is full.");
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
        <legend>Choices (select the correct one)</legend>
        {choices.map((c, i) => (
          <div key={i} className="pr-choice-edit row">
            <input type="radio" name="pr-correct" aria-label={`Choice ${letter(i)} is correct`} checked={correct === i} onChange={() => setCorrect(i)} />
            <b>{letter(i)}</b>
            <input required maxLength={300} value={c} aria-label={`Choice ${letter(i)}`} onChange={e => setChoice(i, e.target.value)} />
            {choices.length > MIN_CHOICES && <button type="button" className="pr-remove" title="Remove choice" onClick={() => drop(i)}><X /></button>}
          </div>
        ))}
        {choices.length < MAX_CHOICES && <button type="button" className="pr-link" onClick={() => setChoices([...choices, ""])}><Plus /> Add choice</button>}
      </fieldset>
      <label>Explanation (optional)
        <textarea rows={2} maxLength={3000} value={explanation} onChange={e => setExplanation(e.target.value)} />
      </label>
      <button className="pr-main">Save question</button>
      <p role="status">{notice}</p>
    </form>
  );
}
