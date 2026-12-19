import { useEffect, useMemo, useState } from "react";
import { Bell, Layers, Pencil, PenLine, Plus, RotateCcw, Trash2 } from "lucide-react";
import { readReminder, writeReminder, type Reminder } from "./reminders";
import { addDeck, CARDS_EVENT, deleteDeck, decks, readDeckNames, renameDeck, grades, intervalLabel, isDue, isNew, newCardId, nextInterval, pick, putCard, rate, readCards, removeCard, type Card, type Grade } from "./cards";

type Tab = "study" | "cards" | "add";
const tabs: [Tab, string, typeof Layers][] = [["study", "Study cards", Layers], ["cards", "All cards", RotateCcw], ["add", "Add card", PenLine]];
const gradeName: Record<Grade, string> = { again: "Again", hard: "Hard", good: "Good", easy: "Easy" };

export default function Flashcards() {
  const [tab, setTab] = useState<Tab>("study"),
    [cards, setCards] = useState(() => readCards(localStorage)),
    [names, setNames] = useState(() => readDeckNames(localStorage)),
    [subject, setSubject] = useState(""), // the deck; "" = every deck
    [lecture, setLecture] = useState(""),
    [editing, setEditing] = useState<Card | null>(null),
    [naming, setNaming] = useState<"" | "new" | "rename">(""),
    [draft, setDraft] = useState("");
  useEffect(() => {
    const sync = () => { setCards(readCards(localStorage)); setNames(readDeckNames(localStorage)); };
    window.addEventListener(CARDS_EVENT, sync);
    return () => window.removeEventListener(CARDS_EVENT, sync);
  }, []);
  const now = Date.now(), all = decks(cards, now, names);
  const deck = all.find(d => d.subject.toLowerCase() === subject.toLowerCase());
  const chosen = pick(cards, deck?.subject ?? "", deck ? lecture : "");
  const due = chosen.filter(c => isDue(c, now));
  function name(e: React.FormEvent) {
    e.preventDefault();
    const ok = naming === "new" ? addDeck(localStorage, draft) : renameDeck(localStorage, deck!.subject, draft);
    if (ok) { setSubject(draft.trim()); setLecture(""); setNaming(""); setDraft(""); }
  }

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
      <div className="fc-decks" role="group" aria-label="Decks">
        <button aria-pressed={!deck} onClick={() => { setSubject(""); setLecture(""); setNaming(""); }}><b>All decks</b><small>{cards.filter(c => isDue(c, now)).length} due · {cards.length} {cards.length === 1 ? "card" : "cards"}</small></button>
        {all.map(d => (
          <button key={d.subject} aria-pressed={deck?.subject === d.subject} onClick={() => { setSubject(d.subject); setLecture(""); setNaming(""); }}>
            <b>{d.subject}</b><small>{d.due} due · {d.total} {d.total === 1 ? "card" : "cards"}</small>
          </button>
        ))}
        <button className="fc-new" onClick={() => { setNaming("new"); setDraft(""); }}><Plus /> New deck</button>
      </div>
      {naming && (
        <form className="fc-name" onSubmit={name}>
          <input autoFocus aria-label="Deck name" value={draft} onChange={e => setDraft(e.target.value)} placeholder={naming === "new" ? "Name your new deck" : "New name for this deck"} maxLength={60} />
          <button className="pr-main" type="submit">{naming === "new" ? "Create deck" : "Rename"}</button>
          <button className="pr-ghost" type="button" onClick={() => setNaming("")}>Cancel</button>
        </form>
      )}
      {deck && !naming && (
        <div className="fc-deckbar">
          <span>Deck <b>{deck.subject}</b></span>
          <button className="pr-ghost" onClick={() => { setNaming("rename"); setDraft(deck.subject); }}><Pencil /> Rename</button>
          <button className="pr-ghost" onClick={() => { if (confirm(`Delete the deck "${deck.subject}" and its ${deck.total} cards?`)) { deleteDeck(localStorage, deck.subject); setSubject(""); } }}><Trash2 /> Delete deck</button>
          <button className="pr-ghost" onClick={() => setTab("add")}><Plus /> Add card</button>
        </div>
      )}
      <div className="pr-tabs" role="tablist">
        {tabs.map(([k, label, Icon]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => { setTab(k); setEditing(null); }}><Icon /> {label}</button>
        ))}
      </div>
      {deck && deck.lectures.length > 0 && tab !== "add" && !editing && (
        <div className="pr-pick">
          <label>Lecture
            <select value={lecture} onChange={e => setLecture(e.target.value)}>
              <option value="">All lectures</option>
              {deck.lectures.map(l => <option key={l.lecture} value={l.lecture || "-"}>{l.lecture || "No lecture"} · {l.due} due of {l.total}</option>)}
            </select>
          </label>
        </div>
      )}
      {tab === "study" && !editing && <Study key={(deck?.subject ?? "") + "|" + lecture + "|" + due.length + "|" + cards.length} due={due} total={chosen.length} edit={setEditing} />}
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
        <CardForm key={editing?.id ?? "new"} cards={cards} names={names} card={editing} subject={deck?.subject ?? ""} lecture={deck && lecture !== "-" ? lecture : ""}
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

function Study({ due, total, edit }: { due: Card[]; total: number; edit: (c: Card) => void }) {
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
    <section className="fc-study">
      <div className="fc-meta">
        <span className="pr-tag">{card.subject}{card.lecture ? " · " + card.lecture : ""}</span>
        <small>{queue.length} left{card.file ? ` · ${card.file}${card.page ? " p. " + card.page : ""}` : ""}</small>
        <button className="fc-edit" onClick={() => edit(card)}><Pencil /> Edit</button>
      </div>
      <div className={"fc-card" + (shown ? " flipped" : "")}>
        <small className="fc-side">Question</small>
        <p className="fc-face" dir="auto">{card.front}</p>
        {shown && (
          <>
            <hr />
            <small className="fc-side">Answer</small>
            <p className="fc-face fc-back" dir="auto">{card.back}</p>
          </>
        )}
      </div>
      {shown ? (
        <div className="fc-grades">
          {grades.map(g => (
            <button key={g} className={"fc-" + g} onClick={() => answer(g)}><small>{intervalLabel(nextInterval(card, g))}</small>{gradeName[g]}</button>
          ))}
        </div>
      ) : <button className="pr-main fc-show" onClick={() => setShown(true)}>Show answer</button>}
    </section>
  );
}

function CardForm({ cards, names, card, subject, lecture, done }: { cards: Card[]; names: string[]; card: Card | null; subject: string; lecture: string; done: () => void }) {
  const [f, setF] = useState({ subject: card?.subject ?? subject, lecture: card?.lecture ?? lecture, front: card?.front ?? "", back: card?.back ?? "" }),
    [error, setError] = useState("");
  const subjects = useMemo(() => [...new Set([...cards.map(c => c.subject), ...names])].sort(), [cards, names]);
  const lectures = useMemo(() => [...new Set(cards.filter(c => c.subject.toLowerCase() === f.subject.trim().toLowerCase()).map(c => c.lecture).filter(Boolean))].sort(), [cards, f.subject]);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  function submit(e: React.FormEvent) {
    e.preventDefault();
    const ok = putCard(localStorage, { ...(card ?? { id: newCardId() }), ...f });
    if (!ok) { setError("Fill in the deck, front and back."); return; }
    done();
  }
  return (
    <form className="pr-card fc-form" onSubmit={submit}>
      <div className="pr-pick">
        <label>Deck<input list="fc-subjects" value={f.subject} onChange={set("subject")} placeholder="Pick a deck or type a new one" required /></label>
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
