import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Bell, Send, ChevronDown, ChevronRight, ImagePlus, Layers, Pencil, PenLine, Plus, RotateCcw, Trash2, X } from "lucide-react";
import { readReminder, writeReminder, type Reminder } from "./reminders";
import { addDeck, CARDS_EVENT, counts, deckTree, deleteDeck, grades, intervalLabel, kindOf, newCardId, nextInterval, pick, putCard, rate, readCards, readDeckNames, removeCard, renameDeck, SEP, studyQueue, type Card, type DeckNode, type Grade } from "./cards";
import { shrinkImage } from "./cardImage";
import { COLORS, paint, paintWith, removes, type Color } from "./cardHl";
import { OPEN_DECK_KEY } from "./reminders";
import { bump } from "../achievements/engine";
import { LazyBoundary, lazyFeature } from "../LazyBoundary";
import { tr } from "../i18n";

// Sending decks needs the account (Supabase) chunk, which loads only when cloud accounts are on.
const cloudOn = !!import.meta.env.VITE_SUPABASE_URL;
const sendDeck = lazyFeature(() => import("../cloud/Account"), (m) => m.SendDeck);
const incoming = lazyFeature(() => import("../cloud/Account"), (m) => m.IncomingDecks);

type Tab = "study" | "cards" | "add";
const tabs: [Tab, string, typeof Layers][] = [["study", "Study cards", Layers], ["cards", "All cards", RotateCcw], ["add", "Add card", PenLine]];
const gradeName: Record<Grade, string> = { again: tr("Again"), hard: tr("Hard"), good: tr("Good"), easy: tr("Easy") };
const num = (n: number, cls: string) => <td className={n ? cls : "zero"}>{n}</td>;

/** Text with the student's highlights, and the card's picture above it. */
function Face({ text, image, highlights }: { text: string; image?: string; highlights: string[] }) {
  return (
    <>
      {image && <img className="fc-img" src={image} alt="" />}
      {text && <p className="fc-face" dir="auto">{paint(text, highlights).map((p, i) => (p.color ? <mark key={i} className={"pr-cue hl-" + p.color}>{p.text}</mark> : p.text))}</p>}
    </>
  );
}

function DeckRows({ nodes, depth, collapsed, toggle, open }: { nodes: DeckNode[]; depth: number; collapsed: Set<string>; toggle: (p: string) => void; open: (p: string) => void }) {
  return (
    <>
      {nodes.map(n => (
        <>
          <tr key={n.path}>
            <th scope="row" style={{ paddingInlineStart: 12 + depth * 22 }}>
              {n.children.length ? (
                <button className="fc-caret" aria-label={collapsed.has(n.path) ? "Show subdecks" : "Hide subdecks"} onClick={() => toggle(n.path)}>{collapsed.has(n.path) ? <ChevronRight /> : <ChevronDown />}</button>
              ) : <span className="fc-caret" />}
              <button className="fc-deck-name" onClick={() => open(n.path)}>{n.name}</button>
            </th>
            {num(n.counts.new, "new")}{num(n.counts.learn, "learn")}{num(n.counts.due, "due")}
          </tr>
          {!collapsed.has(n.path) && <DeckRows nodes={n.children} depth={depth + 1} collapsed={collapsed} toggle={toggle} open={open} />}
        </>
      ))}
    </>
  );
}

/** The Study Plan leaves {subject, lecture, tab} here before it sends the student to Practice. */
function takeOpen(): { subject: string; lecture: string; tab: Tab } | null {
  try {
    const o = JSON.parse(sessionStorage.getItem(OPEN_DECK_KEY) ?? "null");
    sessionStorage.removeItem(OPEN_DECK_KEY);
    if (!o || typeof o.subject !== "string" || !o.subject) return null;
    addDeck(localStorage, o.subject); // a deck for a lecture with no cards yet
    return { subject: o.subject, lecture: typeof o.lecture === "string" ? o.lecture : "", tab: o.tab === "add" ? "add" : "study" };
  } catch { return null; }
}

export default function Flashcards() {
  const [start] = useState(takeOpen), // the Study Plan can open a deck straight away
    [tab, setTab] = useState<Tab>(start?.tab ?? "study"),
    [cards, setCards] = useState(() => readCards(localStorage)),
    [names, setNames] = useState(() => readDeckNames(localStorage)),
    [subject, setSubject] = useState(start?.subject ?? ""), // the open deck's path; "" with `opened` = every deck
    [opened, setOpened] = useState(!!start),
    [collapsed, setCollapsed] = useState<Set<string>>(new Set()),
    [lecture, setLecture] = useState(start?.lecture ?? ""),
    [editing, setEditing] = useState<Card | null>(null),
    [naming, setNaming] = useState<"" | "new" | "sub" | "rename">(""),
    [sending, setSending] = useState(false),
    [draft, setDraft] = useState("");
  useEffect(() => {
    const sync = () => { setCards(readCards(localStorage)); setNames(readDeckNames(localStorage)); };
    window.addEventListener(CARDS_EVENT, sync);
    return () => window.removeEventListener(CARDS_EVENT, sync);
  }, []);
  const now = Date.now(), tree = useMemo(() => deckTree(cards, now, names), [cards, names]); // eslint-disable-line react-hooks/exhaustive-deps
  const exists = (path: string) => tree.some(function has(n: DeckNode): boolean { return n.path.toLowerCase() === path.toLowerCase() || n.children.some(has); });
  const deck = opened && subject && exists(subject) ? subject : "";
  const shown = opened && (!subject || deck); // an open deck that was deleted sends us back to the table
  const chosen = pick(cards, deck, lecture === "" ? "" : lecture);
  const lectures = [...new Map(chosen.map(c => [c.lecture.toLowerCase(), c.lecture])).values()].sort((a, b) => a.localeCompare(b));
  const total = counts(chosen, now), all = counts(cards, now);
  const open = (path: string) => { setSubject(path); setOpened(true); setLecture(""); setTab("study"); setNaming(""); setSending(false); };
  function name(e: React.FormEvent) {
    e.preventDefault();
    const d = draft.split(SEP).map(x => x.trim()).filter(Boolean).join(SEP);
    const ok = naming === "rename" ? renameDeck(localStorage, deck, d) : addDeck(localStorage, d);
    if (!ok) return;
    if (naming === "rename") setSubject(d);
    setNaming(""); setDraft("");
  }

  return (
    <>
      <section className="pr-hero">
        <span className="pr-emblem"><Layers /></span>
        <div>
          <h2>{tr("Flashcards")}</h2>
          <p>{tr("Make cards from your books: select text in Professor AI, then Flashcard › Front / Back.")}</p>
        </div>
        <dl className="pr-stats">
          {([[(shown ? total : all).new, "New"], [(shown ? total : all).learn, "Learn"], [(shown ? total : all).due, "Due"]] as const).map(([n, label]) => <div key={label}><dt>{label}</dt><dd>{n}</dd></div>)}
        </dl>
      </section>
      {!shown && cloudOn && <LazyBoundary label="Decks from friends" feature={incoming} render={() => <incoming.current />} failure={() => null} />}
      {!shown ? (
        <section className="pr-card fc-table-wrap">
          <table className="fc-table">
            <thead><tr><th scope="col">{tr("Deck")}</th><th scope="col">{tr("New")}</th><th scope="col">{tr("Learn")}</th><th scope="col">{tr("Due")}</th></tr></thead>
            <tbody>
              <DeckRows nodes={tree} depth={0} collapsed={collapsed} toggle={p => setCollapsed(c => { const n = new Set(c); n.has(p) ? n.delete(p) : n.add(p); return n; })} open={open} />
              {!tree.length && <tr><td colSpan={4} className="fc-none">{tr("No decks yet. Make cards from a book, or create a deck.")}</td></tr>}
            </tbody>
          </table>
          <div className="fc-table-foot">
            {naming === "new" ? (
              <form className="fc-name" onSubmit={name}>
                <input autoFocus aria-label={tr("Deck name")} value={draft} onChange={e => setDraft(e.target.value)} placeholder={`Deck name (use ${SEP} for a subdeck, like endocrine${SEP}ADH)`} maxLength={200} />
                <button className="pr-main" type="submit">{tr("Create deck")}</button>
                <button className="pr-ghost" type="button" onClick={() => setNaming("")}>{tr("Cancel")}</button>
              </form>
            ) : (
              <>
                <button className="pr-ghost" onClick={() => { setNaming("new"); setDraft(""); }}><Plus /> {tr("New deck")}</button>
                {cards.length > 0 && <button className="pr-ghost" onClick={() => open("")}><Layers /> {tr("Study every deck")}</button>}
              </>
            )}
          </div>
        </section>
      ) : (
        <>
          <div className="fc-deckbar">
            <button className="pr-ghost" onClick={() => { setOpened(false); setEditing(null); setNaming(""); }}><ArrowLeft /> {tr("Decks")}</button>
            <span className="fc-deck-title"><b>{deck ? deck.split(SEP).join(" › ") : "Every deck"}</b></span>
            {deck && !naming && (
              <>
                {cloudOn && chosen.length > 0 && <button className="pr-ghost" onClick={() => setSending(s => !s)}><Send /> {tr("Send to friend")}</button>}
                <button className="pr-ghost" onClick={() => { setNaming("rename"); setDraft(deck); }}><Pencil /> {tr("Rename")}</button>
                <button className="pr-ghost" onClick={() => { setNaming("sub"); setDraft(deck + SEP); }}><Plus /> {tr("Subdeck")}</button>
                <button className="pr-ghost" onClick={() => { if (confirm(`Delete "${deck}", its subdecks and their ${total.total} cards?`)) { deleteDeck(localStorage, deck); setOpened(false); } }}><Trash2 /> {tr("Delete")}</button>
              </>
            )}
          </div>
          {sending && deck && <LazyBoundary label="Send deck" feature={sendDeck} render={() => <sendDeck.current deck={deck} close={() => setSending(false)} />} failure={() => null} />}
          {naming && (
            <form className="fc-name" onSubmit={name}>
              <input autoFocus aria-label={tr("Deck name")} value={draft} onChange={e => setDraft(e.target.value)} maxLength={200} />
              <button className="pr-main" type="submit">{naming === "rename" ? "Rename" : "Create subdeck"}</button>
              <button className="pr-ghost" type="button" onClick={() => setNaming("")}>{tr("Cancel")}</button>
            </form>
          )}
          <div className="pr-tabs" role="tablist">
            {tabs.map(([k, label, Icon]) => (
              <button key={k} role="tab" aria-selected={tab === k} onClick={() => { setTab(k); setEditing(null); }}><Icon /> {label}</button>
            ))}
          </div>
          {lectures.filter(Boolean).length > 0 && tab !== "add" && !editing && (
            <div className="pr-pick">
              <label>{tr("Lecture")}
                <select value={lecture} onChange={e => setLecture(e.target.value)}>
                  <option value="">{tr("All lectures")}</option>
                  {lectures.map(l => <option key={l} value={l || "-"}>{l || "No lecture"}</option>)}
                </select>
              </label>
            </div>
          )}
          {tab === "study" && !editing && <Study key={deck + "|" + lecture + "|" + studyQueue(chosen, now).length + "|" + cards.length} cards={studyQueue(chosen, now)} total={chosen.length} edit={setEditing} />}
          {tab === "cards" && !editing && (
            chosen.length ? (
              <ul className="fc-list">
                {chosen.map(c => {
                  const k = kindOf(c);
                  return (
                    <li key={c.id} className="pr-card">
                      <div className="row"><span className="pr-tag">{c.subject}{c.lecture ? " · " + c.lecture : ""}</span><small>{k === "new" ? "New" : k === "later" ? "Due in " + intervalLabel(Math.ceil((c.due - Date.now()) / 60_000)) : k === "learn" ? "Learning" : "Due now"}</small></div>
                      <div className="fc-text"><b>{tr("Front")}</b><Face text={c.front} image={c.frontImage} highlights={c.highlights} /></div>
                      <div className="fc-text"><b>{tr("Back")}</b><Face text={c.back} image={c.backImage} highlights={c.highlights} /></div>
                      <div className="row">
                        <button className="pr-ghost" onClick={() => setEditing(c)}><Pencil /> {tr("Edit")}</button>
                        <button className="pr-ghost" onClick={() => { if (confirm("Delete this card?")) removeCard(localStorage, c.id); }}><Trash2 /> {tr("Delete")}</button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : <p className="pr-empty">{tr("No cards here yet.")}</p>
          )}
          <Reminders />
          {(tab === "add" || editing) && (
            <CardForm key={editing?.id ?? "new"} cards={cards} names={names} card={editing} subject={deck} lecture={lecture && lecture !== "-" ? lecture : ""}
              done={() => { setEditing(null); if (tab === "add") setTab("study"); }} />
          )}
        </>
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
      <label className="fc-check"><input type="checkbox" checked={r.on} onChange={e => set({ on: e.target.checked })} /> {tr("Tell me in the bell when cards are due")}</label>
      <label>Review time (optional)
        <input type="time" value={r.time} disabled={!r.on} onChange={e => set({ time: e.target.value })} />
        <small>{r.time ? "You are reminded once a day, from this time, if cards are due." : "Empty: you are reminded as soon as cards are due."}</small>
      </label>
      <label className="fc-check"><input type="checkbox" checked={r.sound} disabled={!r.on} onChange={e => set({ sound: e.target.checked })} /> {tr("Play a sound")}</label>
    </details>
  );
}

function Study({ cards, total, edit }: { cards: Card[]; total: number; edit: (c: Card) => void }) {
  const [queue, setQueue] = useState(cards),
    [shown, setShown] = useState(false),
    [done, setDone] = useState(0),
    [pickd, setPickd] = useState<{ text: string; x: number; y: number } | null>(null),
    box = useRef<HTMLDivElement>(null);
  const card = queue[0];
  if (!total) return <p className="pr-empty">{tr("No cards yet. Select text in a book and press Flashcard › Front / Back, or add one by hand.")}</p>;
  if (!card) return <p className="pr-empty">{done ? `Done: ${done} answer${done > 1 ? "s" : ""}.` : "Nothing is due right now."} Come back when more cards are due.</p>;
  function answer(g: Grade) {
    bump(localStorage, "flash.reviews");
    const next = rate(card, g);
    putCard(localStorage, next);
    setDone(n => n + 1);
    setShown(false);
    setPickd(null);
    // A card due again within 15 minutes comes back at the end of this session.
    setQueue(q => (next.due - Date.now() < 15 * 60_000 ? [...q.slice(1), next] : q.slice(1)));
  }
  // Select words on the card to highlight them (select a highlight again to remove it).
  function check() {
    const sel = getSelection(), text = sel?.toString().trim() ?? "", el = box.current;
    const inFace = (n: Node | null | undefined) => !!n && !!(n.nodeType === 1 ? n as Element : n.parentElement)?.closest(".fc-face");
    if (!el || !sel?.rangeCount || !text || !inFace(sel.anchorNode) || !inFace(sel.focusNode)) return setPickd(null);
    const r = sel.getRangeAt(0).getBoundingClientRect(), b = el.getBoundingClientRect();
    setPickd({ text, x: r.left + r.width / 2 - b.left, y: r.top - b.top });
  }
  function highlight(color: Color) {
    if (!pickd) return;
    const next = { ...card, highlights: paintWith(card.highlights, pickd.text, color) };
    putCard(localStorage, next);
    setQueue(q => q.map(c => (c.id === next.id ? next : c)));
    getSelection()?.removeAllRanges();
    setPickd(null);
  }
  const k = kindOf(card);
  return (
    <section className="fc-study">
      <div className="fc-meta">
        <span className="pr-tag">{card.subject.split(SEP).join(" › ")}{card.lecture ? " · " + card.lecture : ""}</span>
        <small>{queue.length} left · <span className={"fc-kind " + k}>{k === "new" ? "New" : k === "learn" ? "Learn" : "Due"}</span>{card.file ? ` · ${card.file}${card.page ? " p. " + card.page : ""}` : ""}</small>
        <button className="fc-edit" onClick={() => edit(card)}><Pencil /> {tr("Edit")}</button>
      </div>
      <div ref={box} className={"fc-card" + (shown ? " flipped" : "")} onMouseUp={check} onKeyUp={check}>
        <small className="fc-side">{tr("Question")}</small>
        <Face text={card.front} image={card.frontImage} highlights={card.highlights} />
        {shown && (
          <>
            <hr />
            <small className="fc-side">{tr("Answer")}</small>
            <div className="fc-back"><Face text={card.back} image={card.backImage} highlights={card.highlights} /></div>
          </>
        )}
        {pickd && (
          <div className="pr-hl-pop fc-colors" style={{ left: pickd.x, top: pickd.y }} onMouseDown={e => e.preventDefault()}>
            {(Object.keys(COLORS) as Color[]).map(c => (
              <button key={c} type="button" className={"fc-dot hl-" + c} title={(removes(card.highlights, pickd.text, c) ? "Remove " : "Highlight ") + COLORS[c].toLowerCase()} aria-label={COLORS[c]} onClick={() => highlight(c)} />
            ))}
          </div>
        )}
      </div>
      {shown ? (
        <div className="fc-grades">
          {grades.map(g => (
            <button key={g} className={"fc-" + g} onClick={() => answer(g)}><small>{intervalLabel(nextInterval(card, g))}</small>{gradeName[g]}</button>
          ))}
        </div>
      ) : <button className="pr-main fc-show" onClick={() => setShown(true)}>{tr("Show answer")}</button>}
    </section>
  );
}

function ImagePick({ label, value, set }: { label: string; value?: string; set: (v?: string) => void }) {
  const [error, setError] = useState("");
  return (
    <div className="fc-imgpick">
      {value ? (
        <div className="fc-imgprev"><img src={value} alt="" /><button type="button" className="pr-ghost" onClick={() => set(undefined)}><X /> {tr("Remove picture")}</button></div>
      ) : (
        <label className="pr-ghost fc-addimg"><ImagePlus /> {label}
          <input type="file" accept="image/*" hidden onChange={async e => {
            const f = e.target.files?.[0]; e.target.value = ""; if (!f) return;
            try { set(await shrinkImage(f)); setError(""); } catch { setError("That file is not a picture."); }
          }} />
        </label>
      )}
      {error && <small className="pr-error">{error}</small>}
    </div>
  );
}

function CardForm({ cards, names, card, subject, lecture, done }: { cards: Card[]; names: string[]; card: Card | null; subject: string; lecture: string; done: () => void }) {
  const [f, setF] = useState({ subject: card?.subject ?? subject, lecture: card?.lecture ?? lecture, front: card?.front ?? "", back: card?.back ?? "" }),
    [img, setImg] = useState<{ front?: string; back?: string }>({ front: card?.frontImage, back: card?.backImage }),
    [hl, setHl] = useState<string[]>(card?.highlights ?? []),
    [sel, setSel] = useState(""),
    [error, setError] = useState("");
  const subjects = useMemo(() => [...new Set([...cards.map(c => c.subject), ...names])].sort(), [cards, names]);
  const lectures = useMemo(() => [...new Set(cards.filter(c => c.subject.toLowerCase() === f.subject.trim().toLowerCase()).map(c => c.lecture).filter(Boolean))].sort(), [cards, f.subject]);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const pickSel = (e: React.SyntheticEvent<HTMLTextAreaElement>) => { const t = e.currentTarget; setSel(t.value.slice(t.selectionStart, t.selectionEnd)); };
  function submit(e: React.FormEvent) {
    e.preventDefault();
    const ok = putCard(localStorage, { ...(card ?? { id: newCardId() }), ...f, frontImage: img.front, backImage: img.back, highlights: hl });
    if (!ok) { setError("Fill in the deck, and the front and back (text or a picture). If it has pictures, the browser storage may be full."); return; }
    done();
  }
  return (
    <form className="pr-card fc-form" onSubmit={submit}>
      <div className="pr-pick">
        <label>{tr("Deck")}<input list="fc-subjects" value={f.subject} onChange={set("subject")} placeholder={`Pick a deck or type a new one (${SEP} makes a subdeck)`} required /></label>
        <label>{tr("Lecture")}<input list="fc-lectures" value={f.lecture} onChange={set("lecture")} placeholder={tr("Which lecture is this card for?")} /></label>
      </div>
      <datalist id="fc-subjects">{subjects.map(s => <option key={s} value={s} />)}</datalist>
      <datalist id="fc-lectures">{lectures.map(s => <option key={s} value={s} />)}</datalist>
      <label>Front (question)<textarea rows={3} value={f.front} onChange={set("front")} onSelect={pickSel} /></label>
      <ImagePick label="Add a picture to the front" value={img.front} set={v => setImg({ ...img, front: v })} />
      <label>Back (answer)<textarea rows={4} value={f.back} onChange={set("back")} onSelect={pickSel} /></label>
      <ImagePick label="Add a picture to the back" value={img.back} set={v => setImg({ ...img, back: v })} />
      {hl.length > 0 && (f.front || f.back) && (
        <div className="fc-preview" aria-label={tr("Highlight preview")}>
          {[f.front, f.back].filter(Boolean).map((t, i) => <p key={i} dir="auto">{paint(t, hl).map((x, j) => (x.color ? <mark key={j} className={"pr-cue hl-" + x.color}>{x.text}</mark> : x.text))}</p>)}
          <button type="button" className="pr-ghost" onClick={() => setHl([])}>{tr("Clear highlights")}</button>
        </div>
      )}
      <div className="fc-hlbar">
        <small className="fc-hint">Select words in the text, then pick a colour{hl.length ? ` (${hl.length} highlighted)` : ""}:</small>
        {(Object.keys(COLORS) as Color[]).map(c => (
          <button key={c} type="button" className={"fc-dot hl-" + c} disabled={!sel.trim()} title={COLORS[c]} aria-label={"Highlight " + COLORS[c].toLowerCase()} onMouseDown={e => e.preventDefault()} onClick={() => setHl(paintWith(hl, sel, c))} />
        ))}
      </div>
      {error && <p role="alert" className="pr-error">{error}</p>}
      <div className="row">
        <button className="pr-main" type="submit"><Plus /> {card ? "Save card" : "Add card"}</button>
        {card && <button className="pr-ghost" type="button" onClick={done}>{tr("Cancel")}</button>}
      </div>
    </form>
  );
}
