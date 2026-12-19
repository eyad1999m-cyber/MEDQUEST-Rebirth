import { useEffect, useMemo, useState } from "react";
import { Bell, Layers, Pencil, PenLine, Plus, RotateCcw, Trash2 } from "lucide-react";
import { readReminder, writeReminder, type Reminder } from "./reminders";
import { CARDS_EVENT, decks, grades, intervalLabel, isDue, isNew, newCardId, nextInterval, pick, putCard, rate, readCards, removeCard, type Card, type Grade } from "./cards";

type Tab = "study" | "cards" | "add";
const tabs: [Tab, string, typeof Layers][] = [["study", "Study cards", Layers], ["cards", "All cards", RotateCcw], ["add", "Add card", PenLine]];
const gradeName: Record<Grade, string> = { again: "Again", hard: "Hard", good: "Good", easy: "Easy" };

export default function Flashcards() {
  const [tab, setTab] = useState<Tab>("study"),
    [cards, setCards] = useState(() => readCards(localStorage)),
    [subject, setSubject] = useState(""), // "" = every subject
    [lecture, setLecture] = useState(""),
    [editing, setEditing] = useState<Card | null>(null);
  useEffect(() => {
    const sync = () => setCards(readCards(localStorage));
    window.addEventListener(CARDS_EVENT, sync);
    return () => window.removeEventListener(CARDS_EVENT, sync);
  }, []);
  const now = Date.now(), all = decks(cards, now);
  const deck = all.find(d => d.subject.toLowerCase() === subject.toLowerCase());
  const chosen = pick(cards, deck?.subject ?? "", deck ? lecture : "");
  const due = chosen.filter(c => isDue(c, now));

  return (
    <>
      <section className="pr-hero">
        <span className="pr-emblem"><Layers /></span>
        <div>
          <h2>Flashcards</h2>
          <p>Make cards from your books: select text in Professor AI, then Card front and Card back.</p>
        </div>
        <dl className="pr-stats">
          {([[cards.filter(c => isDue(c, now)).length, "Due now"], [cards.filter(isNew).length, "New"], [cards.length, "Cards"]] as const).map(([n, label]) => <div key={label}><dt>{label}</dt><dd>{n}</dd></div>)}
        </dl>
      </section>
      <div className="pr-tabs" role="tablist">
        {tabs.map(([k, label, Icon]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => { setTab(k); setEditing(null); }}><Icon /> {label}</button>
        ))}
      </div>
      {tab !== "add" && !editing && (
        <div className="pr-pick">
          <label>Subject
            <select value={deck?.subject ?? ""} onChange={e => { setSubject(e.target.value); setLecture(""); }}>
              <option value="">All subjects ({cards.length})</option>
              {all.map(d => <option key={d.subject} value={d.subject}>{d.subject} · {d.due} due of {d.total}</option>)}
            </select>
          </label>
          <label>Lecture
            <select value={lecture} disabled={!deck} onChange={e => setLecture(e.target.value)}>
              <option value="">All lectures</option>
              {deck?.lectures.map(l => <option key={l.lecture} value={l.lecture || "-"}>{l.lecture || "No lecture"} · {l.due} due of {l.total}</option>)}
            </select>
          </label>
        </div>
      )}
      {tab === "study" && <Study key={(deck?.subject ?? "") + "|" + lecture + "|" + due.length + "|" + cards.length} due={due} total={chosen.length} />}
      {tab === "cards" && !editing && (
        chosen.length ? (
          <ul className="fc-list">
            {chosen.map(c => (
              <li key={c.id} className="pr-card">
                <div className="row"><span className="pr-tag">{c.subject}{c.lecture ? " · " + c.lecture : ""}</span><small>{isNew(c) ? "New" : isDue(c) ? "Due now" : "Due in " + intervalLabel(Math.ceil((c.due - Date.now()) / 60_000))}</small></div>
                <p className="fc-text"><b>Front</b> {c.front}</p>
                <p className="fc-text"><b>Back</b> {c.back}</p>
                <div className="row">
                  <button className="pr-ghost" onClick={() => setEditing(c)}><Pencil /> Edit</button>
                  <button className="pr-ghost" onClick={() => { if (confirm("Delete this card?")) removeCard(localStorage, c.id); }}><Trash2 /> Delete</button>
                </div>
              </li>
            ))}
          </ul>
        ) : <p className="pr-empty">No cards here yet.</p>
      )}
      <Reminders />
      {(tab === "add" || editing) && (
        <CardForm key={editing?.id ?? "new"} cards={cards} card={editing} subject={deck?.subject ?? ""} lecture={deck && lecture !== "-" ? lecture : ""}
          done={() => { setEditing(null); if (tab === "add") setTab("study"); }} />
      )}
    </>
  );
}

function Reminders() {
  const [r, setR] = useState<Reminder>(readReminder);
  const set = (p: Partial<Reminder>) => { const n = { ...r, ...p }; setR(n); writeReminder(n); };
  return (
    <details className="pr-card fc-remind">
      <summary><Bell /> Reminders {r.on ? (r.time ? `· every day at ${r.time}` : "· when cards are due") : "· off"}</summary>
      <label className="fc-check"><input type="checkbox" checked={r.on} onChange={e => set({ on: e.target.checked })} /> Tell me in the bell when cards are due</label>
      <label>Review time (optional)
        <input type="time" value={r.time} disabled={!r.on} onChange={e => set({ time: e.target.value })} />
        <small>{r.time ? "You are reminded once a day, from this time, if cards are due." : "Empty: you are reminded as soon as cards are due."}</small>
      </label>
      <label className="fc-check"><input type="checkbox" checked={r.sound} disabled={!r.on} onChange={e => set({ sound: e.target.checked })} /> Play a sound</label>
    </details>
  );
}

function Study({ due, total }: { due: Card[]; total: number }) {
  const [queue, setQueue] = useState(() => [...due].sort((a, b) => a.due - b.due)),
    [shown, setShown] = useState(false),
    [done, setDone] = useState(0);
  const card = queue[0];
  if (!total) return <p className="pr-empty">No cards yet. Select text in a book and press Card front / Card back, or add one by hand.</p>;
  if (!card) return <p className="pr-empty">{done ? `Done: ${done} answer${done > 1 ? "s" : ""}.` : "Nothing is due right now."} Come back when more cards are due.</p>;
  function answer(g: Grade) {
    const next = rate(card, g);
    putCard(localStorage, next);
    setDone(n => n + 1);
    setShown(false);
    // A card due again within 15 minutes comes back at the end of this session.
    setQueue(q => (next.due - Date.now() < 15 * 60_000 ? [...q.slice(1), next] : q.slice(1)));
  }
  return (
    <section className="pr-card fc-study">
      <div className="row"><span className="pr-tag">{card.subject}{card.lecture ? " · " + card.lecture : ""}</span><small>{queue.length} left{card.file ? ` · ${card.file}${card.page ? " p. " + card.page : ""}` : ""}</small></div>
      <p className="pr-stem fc-face">{card.front}</p>
      {shown ? (
        <>
          <p className="fc-back fc-face">{card.back}</p>
          <div className="fc-grades">
            {grades.map(g => (
              <button key={g} className={"fc-" + g} onClick={() => answer(g)}><small>{intervalLabel(nextInterval(card, g))}</small>{gradeName[g]}</button>
            ))}
          </div>
        </>
      ) : <button className="pr-main" onClick={() => setShown(true)}>Show answer</button>}
    </section>
  );
}

function CardForm({ cards, card, subject, lecture, done }: { cards: Card[]; card: Card | null; subject: string; lecture: string; done: () => void }) {
  const [f, setF] = useState({ subject: card?.subject ?? subject, lecture: card?.lecture ?? lecture, front: card?.front ?? "", back: card?.back ?? "" }),
    [error, setError] = useState("");
  const subjects = useMemo(() => [...new Set(cards.map(c => c.subject))].sort(), [cards]);
  const lectures = useMemo(() => [...new Set(cards.filter(c => c.subject.toLowerCase() === f.subject.trim().toLowerCase()).map(c => c.lecture).filter(Boolean))].sort(), [cards, f.subject]);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  function submit(e: React.FormEvent) {
    e.preventDefault();
    const ok = putCard(localStorage, { ...(card ?? { id: newCardId() }), ...f });
    if (!ok) { setError("Fill in the subject, front and back."); return; }
    done();
  }
  return (
    <form className="pr-card fc-form" onSubmit={submit}>
      <div className="pr-pick">
        <label>Subject<input list="fc-subjects" value={f.subject} onChange={set("subject")} required /></label>
        <label>Lecture<input list="fc-lectures" value={f.lecture} onChange={set("lecture")} placeholder="Which lecture is this card for?" /></label>
      </div>
      <datalist id="fc-subjects">{subjects.map(s => <option key={s} value={s} />)}</datalist>
      <datalist id="fc-lectures">{lectures.map(s => <option key={s} value={s} />)}</datalist>
      <label>Front (question)<textarea rows={3} value={f.front} onChange={set("front")} required /></label>
      <label>Back (answer)<textarea rows={4} value={f.back} onChange={set("back")} required /></label>
      {error && <p role="alert" className="pr-error">{error}</p>}
      <div className="row">
        <button className="pr-main" type="submit"><Plus /> {card ? "Save card" : "Add card"}</button>
        {card && <button className="pr-ghost" type="button" onClick={done}>Cancel</button>}
      </div>
    </form>
  );
}
