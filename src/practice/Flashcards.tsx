import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Bell, Send, ChevronDown, ChevronRight, FolderInput, FolderOutput, FolderPlus, GripVertical, ImagePlus, Layers, Pencil, PenLine, Plus, RotateCcw, Trash2, X } from "lucide-react";
import { createPortal } from "react-dom";
import { readReminder, writeReminder, type Reminder } from "./reminders";
import { addDeck, CARDS_EVENT, cleanCard, counts, LEARN_AHEAD, deckTree, deleteDeck, emptyBin, findDeck, grades, groupOf, intervalLabel, kindOf, leafOf, moveDeck, newCardId, pick, putCard, putCards, rate, readBin, readCards, readDeckNames, removeCard, restoreBin, renameDeck, schedule, ungroup, SEP, studyQueue, type Card, type DeckNode, type Grade } from "./cards";
import { trf } from "../hospital/words";
import { Twice } from "../Twice";
import { shrinkImage } from "./cardImage";
import { COLORS, paint, paintWith, removes, type Color } from "./cardHl";
import { OPEN_CARDS, OPEN_DECK_KEY } from "./reminders";
import { parseCards, type Pair } from "./cardImport";
import LecturePick, { lastLecture } from "./LecturePick";
import { bump } from "../achievements/engine";
import { LazyBoundary, lazyFeature } from "../LazyBoundary";
import { tr } from "../i18n";

// Sending decks needs the account (Supabase) chunk, which loads only when cloud accounts are on.
const cloudOn = !!import.meta.env.VITE_SUPABASE_URL;
const sendDeck = lazyFeature(() => import("../cloud/Account"), (m) => m.SendDeck);
const incoming = lazyFeature(() => import("../cloud/Account"), (m) => m.IncomingDecks);

const TAKEN = "That name is already used here, or it is too long. Pick another name.";
const flat = (nodes: DeckNode[]): string[] => nodes.flatMap(n => [n.path, ...flat(n.children)]);
const label = (path: string) => path.split(SEP).join(" › ");
const CLOSED = "medquest.flashcards.closed.v1"; // groups the student folded
const readClosed = () => { try { const x = JSON.parse(localStorage.getItem(CLOSED) ?? "[]"); return new Set<string>(Array.isArray(x) ? x.filter(p => typeof p === "string") : []); } catch { return new Set<string>(); } };

type Tab = "study" | "cards" | "add";
const tabs: [Tab, string, typeof Layers][] = [["study", "Study cards", Layers], ["cards", "All cards", RotateCcw], ["add", "Add card", PenLine]];
const gradeName: Record<Grade, string> = { again: tr("Again"), hard: tr("Hard"), good: tr("Good"), easy: tr("Easy") };
const num = (n: number, cls: string) => <td className={n ? cls : "zero"}>{n}</td>;

/** Text with the student's highlights, and the card's picture above it. */
function Face({ text, image, highlights }: { text: string; image?: string; highlights: string[] }) {
  return (
    <>
      {image && <img decoding="async" className="fc-img" src={image} alt="" />}
      {text && <p className="fc-face" dir="auto">{paint(text, highlights).map((p, i) => (p.color ? <mark key={i} className={"pr-cue hl-" + p.color}>{p.text}</mark> : p.text))}</p>}
    </>
  );
}

function DeckRows({ nodes, depth, collapsed, toggle, open, moving, move, del, dissolve, groups, over, grip }: { nodes: DeckNode[]; depth: number; collapsed: Set<string>; toggle: (p: string) => void; open: (p: string) => void; moving: string; move: (p: string) => void; del: (p: string) => void; dissolve: (p: string) => void; groups: string[]; over: string; grip: (n: DeckNode) => React.HTMLAttributes<HTMLElement> }) {
  return (
    <>
      {nodes.map(n => (
        <Fragment key={n.path}>
          <tr data-deck={n.path} className={over === n.path ? "over" : undefined}>
            <th scope="row">
              {/* The folder button does the same move without dragging. */}
              <span className="fc-grip" aria-hidden="true" title={tr("Drag into another deck")} {...grip(n)}><GripVertical /></span>
              <span style={{ width: depth * 30, flex: "none" }} />
              {n.children.length ? (
                <button className="fc-caret" aria-label={tr(collapsed.has(n.path) ? "Show subdecks" : "Hide subdecks")} onClick={() => toggle(n.path)}>{collapsed.has(n.path) ? <ChevronRight /> : <ChevronDown />}</button>
              ) : <span className="fc-caret" />}
              <button className="fc-deck-name" data-own dir="auto" onClick={() => open(n.path)}>{n.name}</button>
              <button className="fc-caret fc-move" title={tr("Move to a group")} aria-label={`${tr("Move to a group")}: ${n.name}`} aria-expanded={moving === n.path} onClick={() => move(moving === n.path ? "" : n.path)}><FolderInput /></button>
              {n.children.length > 0 && <button className="fc-caret" title={tr("Remove the group, keep what is inside")} aria-label={`${tr("Remove the group, keep what is inside")}: ${n.name}`} onClick={() => dissolve(n.path)}><FolderOutput /></button>}
              <button className="fc-caret fc-del" title={tr("Delete deck")} aria-label={`${tr("Delete deck")}: ${n.name}`} onClick={() => del(n.path)}><Trash2 /></button>
            </th>
            {num(n.counts.new, "new")}{num(n.counts.learn, "learn")}{num(n.counts.due, "due")}
          </tr>
          {moving === n.path && <tr><td colSpan={4} className="fc-moving"><MoveDeck path={n.path} groups={groups} close={() => move("")} /></td></tr>}
          {!collapsed.has(n.path) && <DeckRows nodes={n.children} depth={depth + 1} {...{ collapsed, toggle, open, moving, move, del, dissolve, groups, over, grip }} />}
        </Fragment>
      ))}
    </>
  );
}

/** Where a deck goes: out of its group, into another one, or into a new one. */
function MoveDeck({ path, groups, close }: { path: string; groups: string[]; close: () => void }) {
  const from = groupOf(path), inside = (g: string) => (g + SEP).toLowerCase().startsWith((path + SEP).toLowerCase());
  const options = groups.filter(g => !inside(g) && g !== from);
  const [to, setTo] = useState("\u0001"), [fresh, setFresh] = useState(""), [error, setError] = useState("");
  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (to === "\u0001") return;
    const g = to === "\u0000new" ? fresh.split(SEP).map(x => x.trim()).filter(Boolean).join(SEP) : to;
    if (to === "\u0000new" && !g) return;
    if (moveDeck(localStorage, path, g)) close(); else setError(tr(TAKEN));
  }
  return (
    <form className="fc-name" onSubmit={submit}>
      <select autoFocus aria-label={tr("Group")} value={to} onChange={e => { setTo(e.target.value); setError(""); }}>
        <option value={"\u0001"} disabled>{tr("Put it inside…")}</option>
        {from && <option value="">{tr("No group")}</option>}
        {options.map(g => <option key={g} data-own value={g}>{label(g)}</option>)}
        <option value={"\u0000new"}>{tr("+ New group…")}</option>
      </select>
      {to === "\u0000new" && <input aria-label={tr("Group name")} placeholder={tr("Group name")} value={fresh} onChange={e => setFresh(e.target.value)} maxLength={100} required />}
      <button className="pr-main" type="submit" disabled={to === "\u0001"}>{tr("Move")}</button>
      <button className="pr-ghost" type="button" onClick={close}>{tr("Cancel")}</button>
      {error && <p role="alert" className="pr-error">{error}</p>}
    </form>
  );
}

/** Makes a group and puts the ticked decks in it. */
function NewGroup({ decks, close }: { decks: string[]; close: () => void }) {
  const [name, setName] = useState(""), [picked, setPicked] = useState<string[]>([]), [error, setError] = useState("");
  function submit(e: React.FormEvent) {
    e.preventDefault();
    const g = name.split(SEP).map(x => x.trim()).filter(Boolean).join(SEP);
    if (!g || !addDeck(localStorage, g)) return setError(tr(TAKEN));
    const left = picked.filter(p => !moveDeck(localStorage, p, g));
    if (left.length) setError(`${tr("These decks could not be moved:")} ${left.join("، ")}`); else close();
  }
  return (
    <form className="fc-name fc-group" onSubmit={submit}>
      <input autoFocus aria-label={tr("Group name")} placeholder={tr("Group name")} value={name} onChange={e => { setName(e.target.value); setError(""); }} maxLength={100} required />
      {decks.length > 0 && (
        <fieldset>
          <legend>{tr("Decks to put in it")}</legend>
          {decks.map(d => <label key={d} className="fc-check"><input type="checkbox" checked={picked.includes(d)} onChange={() => setPicked(p => (p.includes(d) ? p.filter(x => x !== d) : [...p, d]))} /> <span data-own dir="auto">{d}</span></label>)}
        </fieldset>
      )}
      <button className="pr-main" type="submit">{tr("Create group")}</button>
      <button className="pr-ghost" type="button" onClick={close}>{tr("Cancel")}</button>
      {error && <p role="alert" className="pr-error">{error}</p>}
    </form>
  );
}

/** The Study Plan leaves {subject, lecture, tab} here before it sends the student to Practice. */
function takeOpen(): { subject: string; lecture: string; tab: Tab } | null {
  try {
    const o = JSON.parse(sessionStorage.getItem(OPEN_DECK_KEY) ?? "null");
    sessionStorage.removeItem(OPEN_DECK_KEY);
    if (!o || typeof o.subject !== "string" || !o.subject) return null;
    const subject = findDeck(localStorage, o.subject);
    addDeck(localStorage, subject); // a deck for a lecture with no cards yet
    return { subject, lecture: typeof o.lecture === "string" ? o.lecture : "", tab: o.tab === "add" ? "add" : "study" };
  } catch { return null; }
}

export default function Flashcards() {
  const [start] = useState(takeOpen), // the Study Plan can open a deck straight away
    [tab, setTab] = useState<Tab>(start?.tab ?? "study"),
    [cards, setCards] = useState(() => readCards(localStorage)),
    [names, setNames] = useState(() => readDeckNames(localStorage)),
    [subject, setSubject] = useState(start?.subject ?? ""), // the open deck's path; "" with `opened` = every deck
    [opened, setOpened] = useState(!!start),
    [collapsed, setCollapsed] = useState(readClosed),
    [moving, setMoving] = useState(""),
    [drag, setDrag] = useState<{ path: string; name: string; x: number; y: number; over: string | null } | null>(null), // over: "" = out of its group
    [error, setError] = useState(""),
    [lecture, setLecture] = useState(start?.lecture ?? ""),
    [editing, setEditing] = useState<Card | null>(null),
    [naming, setNaming] = useState<"" | "new" | "group" | "sub" | "rename">(""),
    [sending, setSending] = useState(false),
    [many, setMany] = useState(false),
    [draft, setDraft] = useState("");
  useEffect(() => {
    const sync = () => { setCards(readCards(localStorage)); setNames(readDeckNames(localStorage)); };
    window.addEventListener(CARDS_EVENT, sync);
    // A notification or the Study Plan can ask for a deck while this page is already open.
    const jump = () => { const o = takeOpen(); if (o) { open(o.subject); setLecture(o.lecture); setTab(o.tab); setEditing(null); } };
    window.addEventListener(OPEN_CARDS, jump);
    return () => { window.removeEventListener(CARDS_EVENT, sync); window.removeEventListener(OPEN_CARDS, jump); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const now = Date.now(), tree = useMemo(() => deckTree(cards, now, names), [cards, names]); // eslint-disable-line react-hooks/exhaustive-deps
  const exists = (path: string) => tree.some(function has(n: DeckNode): boolean { return n.path.toLowerCase() === path.toLowerCase() || n.children.some(has); });
  const deck = opened && subject && exists(subject) ? subject : "";
  const shown = opened && (!subject || deck); // an open deck that was deleted sends us back to the table
  const chosen = pick(cards, deck, lecture === "" ? "" : lecture);
  const lectures = [...new Map(chosen.map(c => [c.lecture.toLowerCase(), c.lecture])).values()].sort((a, b) => a.localeCompare(b));
  const total = counts(chosen, now), all = counts(cards, now);
  const open = (path: string) => { setSubject(path); setOpened(true); setLecture(""); setTab("study"); setNaming(""); setSending(false); };
  const fold = (next: Set<string>) => { setCollapsed(next); try { localStorage.setItem(CLOSED, JSON.stringify([...next])); } catch { /* full: forgotten on reload */ } };
  /** The deck under the finger, or null where `path` can't go: itself, its own subdecks, the group it is in. */
  function target(path: string, x: number, y: number) {
    const to = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-deck]")?.dataset.deck;
    return to === undefined || to === groupOf(path) || (to + SEP).toLowerCase().startsWith((path + SEP).toLowerCase()) ? null : to;
  }
  const grip = (n: DeckNode) => ({
    onPointerDown: (e: React.PointerEvent) => {
      if (!e.isPrimary || e.button) return;
      e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId);
      setMoving(""); setError(""); setDrag({ path: n.path, name: n.name, x: e.clientX, y: e.clientY, over: null });
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (!drag || !e.isPrimary) return;
      if (e.clientY < 90) window.scrollBy(0, -12); else if (e.clientY > window.innerHeight - 70) window.scrollBy(0, 12);
      setDrag({ ...drag, x: e.clientX, y: e.clientY, over: target(drag.path, e.clientX, e.clientY) });
    },
    onPointerUp: (e: React.PointerEvent) => {
      if (!drag || !e.isPrimary) return;
      const to = target(drag.path, e.clientX, e.clientY);
      setDrag(null);
      if (to === null) return;
      if (!moveDeck(localStorage, drag.path, to)) return setError(tr(TAKEN));
      if (collapsed.has(to)) fold(new Set([...collapsed].filter(p => p !== to))); // show where it went
    },
    onPointerCancel: () => setDrag(null),
  });
  const [binOpen, setBinOpen] = useState(false);
  const dissolve = (path: string) => { if (confirm(`Remove the group "${path}" only? What is inside it moves out.`)) { ungroup(localStorage, path); setMoving(""); } };
  const del = (path: string) => { if (confirm(`Delete "${path}", its subdecks and their ${pick(cards, path, "").length} cards?`)) { deleteDeck(localStorage, path); setOpened(false); setMoving(""); } };
  function name(e: React.FormEvent) {
    e.preventDefault();
    const d = draft.split(SEP).map(x => x.trim()).filter(Boolean).join(SEP);
    if (!d) return;
    // Rename and Subdeck show only the deck's own name; the group in front of it stays.
    const base = naming === "rename" ? groupOf(deck) : naming === "sub" ? deck : "", path = (base ? base + SEP : "") + d;
    const ok = path.length <= 200 && (naming === "rename" ? renameDeck(localStorage, deck, path) : addDeck(localStorage, path));
    if (!ok) return setError(tr(TAKEN));
    if (naming === "rename") setSubject(path);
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
          {([[(shown ? total : all).new, "New"], [(shown ? total : all).learn, "Learn"], [(shown ? total : all).due, "Due"]] as const).map(([n, l]) => <div key={l}><dt>{l}</dt><dd>{n}</dd></div>)}
        </dl>
      </section>
      {!shown && cloudOn && <LazyBoundary label="Decks from friends" feature={incoming} render={() => <incoming.current />} failure={() => null} />}
      {!shown ? (
        <section className="pr-card fc-table-wrap">
          <table className="fc-table">
            <thead><tr data-deck="" className={drag?.over === "" ? "over" : undefined}><th scope="col">{tr(drag && groupOf(drag.path) ? "Drop here to take it out" : "Deck")}</th><th scope="col">{tr("New")}</th><th scope="col">{tr("Learn")}</th><th scope="col">{tr("Due")}</th></tr></thead>
            <tbody>
              <DeckRows nodes={tree} depth={0} collapsed={collapsed} open={open} moving={moving} move={setMoving} del={del} dissolve={dissolve} groups={flat(tree)} over={drag?.over ?? ""} grip={grip}
                toggle={p => { const n = new Set(collapsed); if (!n.delete(p)) n.add(p); fold(n); }} />
              {!tree.length && <tr><td colSpan={4} className="fc-none">{tr("No decks yet. Make cards from a book, or create a deck.")}</td></tr>}
            </tbody>
          </table>
          {drag && createPortal(<div className="fc-ghost" data-own dir="auto" style={{ left: drag.x, top: drag.y }}>{drag.name}</div>, document.body)}
          <div className="fc-table-foot">
            {!naming && error && <p role="alert" className="pr-error">{error}</p>}
            {naming === "group" ? <NewGroup decks={tree.map(n => n.path)} close={() => setNaming("")} /> : naming === "new" ? (
              <form className="fc-name" onSubmit={name}>
                <input autoFocus aria-label={tr("Deck name")} value={draft} onChange={e => { setDraft(e.target.value); setError(""); }} placeholder={tr("Deck name")} maxLength={200} />
                <button className="pr-main" type="submit">{tr("Create deck")}</button>
                <button className="pr-ghost" type="button" onClick={() => setNaming("")}>{tr("Cancel")}</button>
                {error && <p role="alert" className="pr-error">{error}</p>}
              </form>
            ) : (
              <>
                <button className="pr-ghost" onClick={() => { setNaming("new"); setDraft(""); }}><Plus /> {tr("New deck")}</button>
                <button className="pr-ghost" onClick={() => setNaming("group")}><FolderPlus /> {tr("New group")}</button>
                {cards.length > 0 && <button className="pr-ghost" onClick={() => open("")}><Layers /> {tr("Study every deck")}</button>}
                <button className="pr-ghost" aria-expanded={binOpen} onClick={() => setBinOpen(!binOpen)}><Trash2 /> {tr("Bin")} ({readBin(localStorage).length})</button>
              </>
            )}
          </div>
          {binOpen && <ul className="fc-bin" aria-label={tr("Bin")}>
            {!readBin(localStorage).length && <li>{tr("The bin is empty.")}</li>}
            {readBin(localStorage).map(e => <li key={e.at}>
              <span><b data-own dir="auto">{e.name}</b><small>{trf("{n} cards", { n: e.cards.length })} · {new Date(e.at).toLocaleDateString()}</small></span>
              <button className="pr-ghost" onClick={() => restoreBin(localStorage, e.at)}><RotateCcw /> {tr("Restore")}</button>
              <Twice className="pr-ghost" onSure={() => emptyBin(localStorage, e.at)}><X /> {tr("Delete forever")}</Twice>
            </li>)}
          </ul>}
        </section>
      ) : (
        <>
          <div className="fc-deckbar">
            <button className="pr-ghost" onClick={() => { setOpened(false); setEditing(null); setNaming(""); }}><ArrowLeft /> {tr("Decks")}</button>
            <span className="fc-deck-title">{deck ? <b data-own dir="auto">{label(deck)}</b> : <b>{tr("Every deck")}</b>}</span>
            {deck && !naming && (
              <>
                {cloudOn && chosen.length > 0 && <button className="pr-ghost" onClick={() => setSending(s => !s)}><Send /> {tr("Send to friend")}</button>}
                <button className="pr-ghost" onClick={() => { setNaming("rename"); setDraft(leafOf(deck)); }}><Pencil /> {tr("Rename")}</button>
                <button className="pr-ghost" onClick={() => { setNaming("sub"); setDraft(""); }}><Plus /> {tr("Subdeck")}</button>
                <button className="pr-ghost" onClick={() => del(deck)}><Trash2 /> {tr("Delete")}</button>
              </>
            )}
          </div>
          {sending && deck && <LazyBoundary label="Send deck" feature={sendDeck} render={() => <sendDeck.current deck={deck} close={() => setSending(false)} />} failure={() => null} />}
          {naming && (
            <form className="fc-name" onSubmit={name}>
              <input autoFocus aria-label={tr("Deck name")} value={draft} onChange={e => { setDraft(e.target.value); setError(""); }} maxLength={200} />
              <button className="pr-main" type="submit">{tr(naming === "rename" ? "Rename" : "Create subdeck")}</button>
              <button className="pr-ghost" type="button" onClick={() => setNaming("")}>{tr("Cancel")}</button>
            </form>
          )}
          {error && naming && <p role="alert" className="pr-error">{error}</p>}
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
                      <div className="row"><span className="pr-tag">{c.subject}{c.lecture ? " · " + c.lecture : ""}{c.page ? " · p. " + c.page : ""}</span><small>{k === "new" ? "New" : k === "later" ? "Due in " + intervalLabel(Math.ceil((c.due - Date.now()) / 60_000)) : k === "learn" ? "Learning" : "Due now"}</small></div>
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
          {tab === "add" && !editing && (
            <div className="pr-tabs" role="tablist">
              <button role="tab" aria-selected={!many} onClick={() => setMany(false)}>{tr("One card")}</button>
              <button role="tab" aria-selected={many} onClick={() => setMany(true)}>{tr("Many cards")}</button>
            </div>
          )}
          {tab === "add" && many && !editing && <BulkForm subject={deck} lecture={lecture && lecture !== "-" ? lecture : ""} done={() => setTab("cards")} />}
          {(tab === "add" && !many || editing) && (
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

/** How full the browser's storage is and what takes the most of it, for when a save fails. */
function storageReport(s: Storage) {
  const sizes = Object.keys(s).map(k => [k, (k.length + (s.getItem(k)?.length ?? 0)) / 1024] as const).sort((a, b) => b[1] - a[1]);
  return `${Math.round(sizes.reduce((n, x) => n + x[1], 0))}K: ` + sizes.slice(0, 4).map(([k, n]) => `${k.replace("medquest.", "")} ${Math.round(n)}K`).join(", ");
}

function Study({ cards, total, edit }: { cards: Card[]; total: number; edit: (c: Card) => void }) {
  const [queue, setQueue] = useState(cards),
    [shown, setShown] = useState(false),
    [done, setDone] = useState(0),
    [unsaved, setUnsaved] = useState(""),
    [pickd, setPickd] = useState<{ text: string; x: number; y: number } | null>(null),
    box = useRef<HTMLDivElement>(null);
  const card = queue[0];
  // A pencil dragged over the words marks them at once, in the colour chosen above the card. A finger or mouse selects first, as before.
  const [ink, setInk] = useState<Color>("y"), from = useRef<{ node: Node; offset: number } | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    // Safari would scroll the page under the pencil.
    const hold = (e: TouchEvent) => { if (e.cancelable && (e.target as Element).closest(".fc-face") && [...e.changedTouches].some(t => (t as Touch & { touchType?: string }).touchType === "stylus")) e.preventDefault(); };
    const kinds = ["touchstart", "touchmove", "touchend"] as const;
    kinds.forEach(k => el.addEventListener(k, hold, { passive: false }));
    return () => kinds.forEach(k => el.removeEventListener(k, hold));
  }, [card?.id]);
  /** The word under the pencil, or null outside the card's text. */
  function wordAt(e: React.PointerEvent) {
    const r = document.caretRangeFromPoint?.(e.clientX, e.clientY), node = r?.startContainer;
    if (!node || node.nodeType !== Node.TEXT_NODE || !node.parentElement?.closest(".fc-face")) return null;
    const s = node.textContent ?? "";
    let a = r!.startOffset, b = a;
    while (a > 0 && !/\s/.test(s[a - 1])) a--;
    while (b < s.length && !/\s/.test(s[b])) b++;
    return a < b ? { node, a, b } : null;
  }
  function stroke(e: React.PointerEvent) {
    const w = from.current && wordAt(e);
    if (!w) return;
    const start = from.current!, back = w.node === start.node ? w.a < start.offset : !!(start.node.compareDocumentPosition(w.node) & Node.DOCUMENT_POSITION_PRECEDING);
    getSelection()?.setBaseAndExtent(start.node, start.offset, w.node, back ? w.a : w.b);
  }
  function penDown(e: React.PointerEvent) {
    const w = e.pointerType === "pen" ? wordAt(e) : null;
    if (!w) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    from.current = { node: w.node, offset: w.a };
    getSelection()?.setBaseAndExtent(w.node, w.a, w.node, w.b);
  }
  function penUp(e: React.PointerEvent) {
    if (!from.current) return;
    stroke(e);
    from.current = null;
    mark(getSelection()?.toString().trim() ?? "", ink);
  }
  // Select words on the card to highlight them (select a highlight again to remove it).
  // selectionchange, not mouseup: a finger selection on iPad sends no mouse events.
  const checkRef = useRef(check);
  checkRef.current = check;
  useEffect(() => {
    let t = 0;
    const changed = () => { clearTimeout(t); t = window.setTimeout(() => checkRef.current(), 300); };
    document.addEventListener("selectionchange", changed);
    return () => { clearTimeout(t); document.removeEventListener("selectionchange", changed); };
  }, []);
  if (!total) return <p className="pr-empty">{tr("No cards yet. Select text in a book and press Flashcard › Front / Back, or add one by hand.")}</p>;
  if (!card) return <p className="pr-empty">{done ? `Done: ${done} answer${done > 1 ? "s" : ""}.` : "Nothing is due right now."} Come back when more cards are due.</p>;
  function answer(g: Grade) {
    bump(localStorage, "flash.reviews");
    const next = rate(card, g);
    setUnsaved(putCard(localStorage, next) ? "" : storageReport(localStorage));
    setDone(n => n + 1);
    setShown(false);
    setPickd(null);
    // A card due again within Anki's learn-ahead time comes back at the end of this session.
    setQueue(q => (next.due - Date.now() < LEARN_AHEAD ? [...q.slice(1), next] : q.slice(1)));
  }
  function check() {
    if (from.current) return; // a pencil stroke marks on its own
    const sel = getSelection(), text = sel?.toString().trim() ?? "", el = box.current;
    const inFace = (n: Node | null | undefined) => !!n && !!(n.nodeType === 1 ? n as Element : n.parentElement)?.closest(".fc-face");
    if (!el || !sel?.rangeCount || !text || !inFace(sel.anchorNode) || !inFace(sel.focusNode)) return setPickd(null);
    const r = sel.getRangeAt(0).getBoundingClientRect(), b = el.getBoundingClientRect();
    setPickd({ text, x: r.left + r.width / 2 - b.left, y: r.bottom - b.top }); // under the words: iPad puts its own menu above them
  }
  function highlight(color: Color) {
    setInk(color);
    if (pickd) mark(pickd.text, color);
  }
  function mark(text: string, color: Color) {
    if (!text) return;
    const next = { ...card, highlights: paintWith(card.highlights, text, color) };
    putCard(localStorage, next);
    setQueue(q => q.map(c => (c.id === next.id ? next : c)));
    getSelection()?.removeAllRanges();
    setPickd(null);
  }
  const k = kindOf(card);
  return (
    <section className="fc-study">
      {unsaved && <p className="pr-empty" role="alert" dir="ltr">Your answer was NOT saved on this device. Please send a photo of this line. {unsaved}</p>}
      <div className="fc-meta">
        <span className="pr-tag">{card.subject.split(SEP).join(" › ")}{card.lecture ? " · " + card.lecture : ""}</span>
        <small>{queue.length} left · <span className={"fc-kind " + k}>{k === "new" ? "New" : k === "learn" ? "Learn" : "Due"}</span>{card.file ? ` · ${card.file}` : ""}{card.page ? ` · p. ${card.page}` : ""}</small>
        <button className="fc-edit" onClick={() => edit(card)}><Pencil /> {tr("Edit")}</button>
      </div>
      <div className="fc-inks" role="group" aria-label={tr("Pencil colour")}>
        <PenLine aria-hidden /> <small>{tr("Drag the pencil over words")}</small>
        {(Object.keys(COLORS) as Color[]).map(c => <button key={c} type="button" className={"fc-dot hl-" + c} aria-pressed={ink === c} aria-label={COLORS[c]} onClick={() => setInk(c)} />)}
      </div>
      <div ref={box} className={"fc-card" + (shown ? " flipped" : "")} onPointerDown={penDown} onPointerMove={stroke} onPointerUp={penUp} onPointerCancel={() => { from.current = null; }}>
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
          <div className="pr-hl-pop fc-colors below" style={{ left: pickd.x, top: pickd.y }} onPointerDown={e => e.preventDefault()} onMouseDown={e => e.preventDefault()}>
            {(Object.keys(COLORS) as Color[]).map(c => (
              <button key={c} type="button" className={"fc-dot hl-" + c} title={(removes(card.highlights, pickd.text, c) ? "Remove " : "Highlight ") + COLORS[c].toLowerCase()} aria-label={COLORS[c]} onClick={() => highlight(c)} />
            ))}
          </div>
        )}
      </div>
      {shown ? (
        <div className="fc-grades">
          {grades.map(g => (
            <button key={g} className={"fc-" + g} onClick={() => answer(g)}><small>{intervalLabel(schedule(card, g).interval)}</small>{gradeName[g]}</button>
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
        <div className="fc-imgprev"><img decoding="async" src={value} alt="" /><button type="button" className="pr-ghost" onClick={() => set(undefined)}><X /> {tr("Remove picture")}</button></div>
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
  const [f, setF] = useState({ subject: card?.subject ?? subject, lecture: card?.lecture ?? (lecture || lastLecture()), front: card?.front ?? "", back: card?.back ?? "" }),
    [img, setImg] = useState<{ front?: string; back?: string }>({ front: card?.frontImage, back: card?.backImage }),
    [hl, setHl] = useState<string[]>(card?.highlights ?? []),
    [sel, setSel] = useState(""),
    [page, setPage] = useState(card?.page ? String(card.page) : ""),
    [error, setError] = useState("");
  const subjects = useMemo(() => [...new Set([...cards.map(c => c.subject), ...names])].sort(), [cards, names]);
  const lectures = useMemo(() => [...new Set(cards.filter(c => c.subject.toLowerCase() === f.subject.trim().toLowerCase()).map(c => c.lecture).filter(Boolean))].sort(), [cards, f.subject]);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const changed = () => {
      const t = document.activeElement;
      if (t instanceof HTMLTextAreaElement && form.current?.contains(t)) setSel(t.value.slice(t.selectionStart, t.selectionEnd));
    };
    document.addEventListener("selectionchange", changed);
    return () => document.removeEventListener("selectionchange", changed);
  }, []);
  function submit(e: React.FormEvent) {
    e.preventDefault();
    const ok = putCard(localStorage, { ...(card ?? { id: newCardId() }), ...f, frontImage: img.front, backImage: img.back, highlights: hl, page: Number(page) || undefined });
    if (!ok) { setError("Fill in the deck, and the front and back (text or a picture). If it has pictures, the browser storage may be full."); return; }
    done();
  }
  return (
    <form ref={form} className="pr-card fc-form" onSubmit={submit}>
      <div className="pr-pick">
        <label>{tr("Deck")}<input list="fc-subjects" value={f.subject} onChange={set("subject")} placeholder={`Pick a deck or type a new one (${SEP} makes a subdeck)`} required /></label>
        <LecturePick list="fc-lectures" value={f.lecture} set={v => setF(x => ({ ...x, lecture: v }))} />
        <label>{tr("Book page (optional)")}<input type="number" inputMode="numeric" min={1} value={page} onChange={e => setPage(e.target.value)} /></label>
      </div>
      <datalist id="fc-subjects">{subjects.map(s => <option key={s} value={s} />)}</datalist>
      <datalist id="fc-lectures">{lectures.map(s => <option key={s} value={s} />)}</datalist>
      <label>Front (question)<textarea rows={3} value={f.front} onChange={set("front")} /></label>
      <ImagePick label="Add a picture to the front" value={img.front} set={v => setImg({ ...img, front: v })} />
      <label>Back (answer)<textarea rows={4} value={f.back} onChange={set("back")} /></label>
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
          <button key={c} type="button" className={"fc-dot hl-" + c} disabled={!sel.trim()} title={COLORS[c]} aria-label={"Highlight " + COLORS[c].toLowerCase()} onPointerDown={e => e.preventDefault()} onMouseDown={e => e.preventDefault()} onClick={() => setHl(paintWith(hl, sel, c))} />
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

/** Several cards in one go: typed rows, or pasted text / JSON / a file that fills the rows. */
function BulkForm({ subject, lecture, done }: { subject: string; lecture: string; done: () => void }) {
  const blank = () => ({ front: "", back: "" });
  const [deck, setDeck] = useState(subject), [lec, setLec] = useState(() => lecture || lastLecture()), [rows, setRows] = useState<Pair[]>([blank(), blank()]),
    [paste, setPaste] = useState(""), [error, setError] = useState(""), [page, setPage] = useState("");
  const filled = rows.filter(r => r.front.trim() || r.back.trim());
  const edit = (i: number, k: "front" | "back", v: string) => setRows(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  function read(text: string) {
    const list = parseCards(text);
    if (!list) return setError(tr("Could not read it. Use JSON, or one card per line: front | back"));
    setRows([...filled, ...list]); setPaste(""); setError("");
  }
  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!deck.trim() || !filled.length || filled.some(r => !r.front.trim() || !r.back.trim())) return setError(tr("Fill in the deck, and a front and back for every card."));
    const list = filled.flatMap(r => cleanCard({ id: newCardId(), subject: deck, lecture: r.lecture ?? lec, front: r.front, back: r.back, highlights: [], page: r.page ?? (Number(page) || undefined) }) ?? []);
    if (list.length !== filled.length || !putCards(localStorage, list)) return setError(tr("The cards could not be saved. The browser storage may be full."));
    done();
  }
  return (
    <form className="pr-card fc-form" onSubmit={submit}>
      <div className="pr-pick">
        <label>{tr("Deck")}<input value={deck} onChange={e => setDeck(e.target.value)} required /></label>
        <LecturePick value={lec} set={setLec} />
        <label>{tr("Book page (optional)")}<input type="number" inputMode="numeric" min={1} value={page} onChange={e => setPage(e.target.value)} /></label>
      </div>
      <label>{tr("Paste text or JSON")}<textarea rows={4} dir="auto" value={paste} onChange={e => setPaste(e.target.value)} onPaste={e => { const t = e.clipboardData.getData("text"); if (!paste.trim() && parseCards(t)) { e.preventDefault(); read(t); } }} placeholder={'front | back\nfront | back\n\n[{"front": "…", "back": "…"}]'} /></label>
      <div className="row">
        <button className="pr-ghost" type="button" disabled={!paste.trim()} onClick={() => read(paste)}>{tr("Make cards from the text")}</button>
        <label className="pr-ghost fc-file">{tr("Choose a file")}<input type="file" accept=".json,.txt,.tsv,application/json,text/plain" onChange={e => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void f.text().then(read); }} /></label>
      </div>
      {rows.map((r, i) => (
        <div key={i} className="fc-row">
          <textarea rows={2} dir="auto" aria-label={`${tr("Front")} ${i + 1}`} placeholder={`${tr("Front")} ${i + 1}`} value={r.front} onChange={e => edit(i, "front", e.target.value)} />
          <textarea rows={2} dir="auto" aria-label={`${tr("Back")} ${i + 1}`} placeholder={tr("Back")} value={r.back} onChange={e => edit(i, "back", e.target.value)} />
          <button type="button" className="fc-caret fc-del" aria-label={`${tr("Delete")} ${i + 1}`} onClick={() => setRows(rows.filter((_, j) => j !== i))}><X /></button>
        </div>
      ))}
      <button className="pr-ghost" type="button" onClick={() => setRows([...rows, blank()])}><Plus /> {tr("Another card")}</button>
      {error && <p role="alert" className="pr-error">{error}</p>}
      <div className="row"><button className="pr-main" type="submit" disabled={!filled.length}><Plus /> {tr("Add cards")} ({filled.length})</button></div>
    </form>
  );
}
