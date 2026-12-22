import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Plus, Trash2 } from "lucide-react";
import { readSamples } from "../focus/samples";
import { WALLET_EVENT } from "../economy/wallet";
import { readAdded, removePatient, type Added } from "./added";
import AddPatient from "./AddPatient";
import { readHistory, type Outcome } from "./care";
import { person, portrait, type Person } from "./people";
import { keepWard } from "./share";
import { tr } from "../i18n";
import { shortDate as day, shown, trf } from "./words";

type Entry = (Outcome & { state: string }) | Added; // left the ward (or is in it now), or written by the student
const PER_PAGE = 8;

/** The book of every patient the student has had, newest first; the one in the ward now is on top. */
export default function Archive() {
  const load = (): Entry[] => {
    const c = keepWard(localStorage, readSamples(localStorage).map(s => s.completedAt), Date.now()), w = c.ward;
    const now: Outcome & { state: string } = {
      patient: w.patient, since: w.since, who: w.who, end: c.end ?? Date.now(), died: c.died, cares: c.done, absent: c.absent,
      blood: c.transfused || undefined, potions: w.potions?.length, state: c.died ? "Died" : c.complete ? "Recovered" : "In care",
    };
    const past: Entry[] = [...readHistory(localStorage).map(o => ({ ...o, state: o.died ? "Died" : "Recovered" })), ...readAdded(localStorage)];
    return [now, ...past.sort((a, b) => ("id" in b ? b.id : b.end) - ("id" in a ? a.id : a.end))];
  };
  const [records, setRecords] = useState(load), [writing, setWriting] = useState(false), [sure, setSure] = useState(false);
  useEffect(() => { // the account may bring patients added on another device
    const refresh = () => setRecords(load());
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, []);
  const [page, setPage] = useState(0), [picked, setOpen] = useState(0), open = Math.min(picked, records.length - 1), pages = Math.ceil(records.length / PER_PAGE);
  const show = (at: number) => { setOpen(at); setPage(Math.floor(at / PER_PAGE)); setWriting(false); setSure(false); };
  const turn = (by: number) => show((page + by) * PER_PAGE);
  /** Shows the changed book and sends it to the account. */
  const changed = (find: (o: Entry) => boolean) => {
    const next = load();
    setRecords(next); show(Math.max(0, next.findIndex(find))); window.dispatchEvent(new Event(WALLET_EVENT));
  };
  const r = records[open], p = who(r);
  const facts = "id" in r ? [["Age", String(p.age)], ["Blood type", p.blood], ["Diagnosis", p.illness], ["Added on", day(r.id)]] : treated(r);
  return (
    <section className="hs-book" aria-label={tr("Patient archive")}>
      <div className="hs-page-left">
        <div className="hs-book-top"><h3>{tr("My patients")}</h3><button type="button" className="hs-add" aria-expanded={writing} onClick={() => setWriting(true)}><Plus /> {tr("Add a patient")}</button></div>
        <ol start={page * PER_PAGE + 1}>
          {records.slice(page * PER_PAGE, (page + 1) * PER_PAGE).map((o, i) => {
            const at = page * PER_PAGE + i;
            return (
              <li key={"id" in o ? o.id : `${o.patient}-${o.since}`}>
                <button type="button" aria-pressed={at === open && !writing} onClick={() => show(at)}><span>{who(o).name}</span><small className={o.state.split(" ")[0].toLowerCase()}>{tr(o.state)}</small></button>
              </li>
            );
          })}
        </ol>
        <p className="hs-turn">
          <button type="button" aria-label={tr("Newer patients")} disabled={!page} onClick={() => turn(-1)}><ArrowLeft /></button>
          <span>{trf("Page {n} of {of}", { n: page + 1, of: pages })}</span>
          <button type="button" aria-label={tr("Older patients")} disabled={page + 1 >= pages} onClick={() => turn(1)}><ArrowRight /></button>
        </p>
      </div>
      {writing ? <AddPatient close={() => setWriting(false)} saved={id => changed(o => "id" in o && o.id === id)} /> : <div className="hs-page-right" aria-live="polite" key={open}>
        <div className="hs-photo">{portrait(p, "stand").map(src => <img key={src} src={src} alt="" />)}</div>
        <div><h3>{p.name}</h3><p>{"id" in r ? tr("Added by you") : trf("Patient no. {n}", { n: String(r.patient + 1).padStart(4, "0") })}</p></div>
        <dl>{facts.map(([k, v]) => v && <div key={k}><dt>{tr(k)}</dt><dd><bdi>{v}</bdi></dd></div>)}</dl>
        <b className={"hs-stamp " + r.state.split(" ")[0].toLowerCase()}>{tr(r.state)}</b>
        {"id" in r && <button type="button" className="hs-remove" onClick={() => { if (!sure) return setSure(true); removePatient(localStorage, r.id); changed(() => false); }}><Trash2 /> {tr(sure ? "Tap again to delete" : "Delete")}</button>}
      </div>}
    </section>
  );
}

const who = (o: Entry): Omit<Person, "first"> => "id" in o ? o : shown(person(o));
/** What the archive tells about a patient who was in the ward. */
function treated(r: Outcome & { state: string }): [string, string | undefined][] {
  const p = shown(person(r)), stay = Math.round((new Date(r.end).setHours(0, 0, 0, 0) - new Date(r.since).setHours(0, 0, 0, 0)) / 86_400_000) + 1;
  const given = [r.blood && tr("Blood transfusion"), r.potions && (r.potions > 1 ? trf("{n} potions", { n: r.potions }) : tr("Potion"))].filter(Boolean).join(tr(", "));
  return [
    ["Age", String(p.age)], ["Blood type", p.blood], ["Diagnosis", p.illness], ["Admitted", day(r.since)],
    [r.died ? "Date of death" : "Went home", r.state === "In care" ? tr("Still in care") : day(r.end)], ["Days in hospital", String(stay)],
    ["Care days", r.cares === undefined ? undefined : String(r.cares)], ["Absent days", r.absent === undefined ? undefined : String(r.absent)],
    ["Treatment", given || (r.cares === undefined ? undefined : tr("Focus sessions"))],
  ];
}
