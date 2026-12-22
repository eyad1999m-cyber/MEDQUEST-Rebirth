import { useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { readSamples } from "../focus/samples";
import { readHistory, type Outcome } from "./care";
import { person, portrait } from "./people";
import { keepWard } from "./share";

const PER_PAGE = 8;
const day = (t: number) => new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** The book of every patient the student has had, newest first; the one in the ward now is on top. */
export default function Archive() {
  const [records] = useState(() => {
    const c = keepWard(localStorage, readSamples(localStorage).map(s => s.completedAt), Date.now()), w = c.ward;
    const now: Outcome & { state: string } = {
      patient: w.patient, since: w.since, who: w.who, end: c.end ?? Date.now(), died: c.died, cares: c.done, absent: c.absent,
      blood: c.transfused || undefined, potions: w.potions?.length, state: c.died ? "Died" : c.complete ? "Recovered" : "In care",
    };
    return [now, ...readHistory(localStorage).map(o => ({ ...o, state: o.died ? "Died" : "Recovered" })).reverse()];
  });
  const [page, setPage] = useState(0), [open, setOpen] = useState(0), pages = Math.ceil(records.length / PER_PAGE);
  const turn = (by: number) => { setPage(page + by); setOpen((page + by) * PER_PAGE); };
  const r = records[open], p = person(r), stay = Math.round((new Date(r.end).setHours(0, 0, 0, 0) - new Date(r.since).setHours(0, 0, 0, 0)) / 86_400_000) + 1;
  const given = [r.blood && "Blood transfusion", r.potions && (r.potions > 1 ? `${r.potions} potions` : "Potion")].filter(Boolean).join(", ");
  const facts: [string, string | undefined][] = [
    ["Age", String(p.age)], ["Blood type", p.blood], ["Diagnosis", p.illness], ["Admitted", day(r.since)],
    [r.died ? "Died" : "Went home", r.state === "In care" ? "Still in care" : day(r.end)], ["Days in hospital", String(stay)],
    ["Care days", r.cares === undefined ? undefined : String(r.cares)], ["Absent days", r.absent === undefined ? undefined : String(r.absent)],
    ["Treatment", given || (r.cares === undefined ? undefined : "Focus sessions")],
  ];
  return (
    <section className="hs-book" aria-label="Patient archive">
      <div className="hs-page-left">
        <h3>My patients</h3>
        <ol start={page * PER_PAGE + 1}>
          {records.slice(page * PER_PAGE, (page + 1) * PER_PAGE).map((o, i) => {
            const at = page * PER_PAGE + i;
            return (
              <li key={`${o.patient}-${o.since}`}>
                <button type="button" aria-pressed={at === open} onClick={() => setOpen(at)}><span>{person(o).name}</span><small className={o.state.split(" ")[0].toLowerCase()}>{o.state}</small></button>
              </li>
            );
          })}
        </ol>
        <p className="hs-turn">
          <button type="button" aria-label="Newer patients" disabled={!page} onClick={() => turn(-1)}><ArrowLeft /></button>
          <span>Page {page + 1} of {pages}</span>
          <button type="button" aria-label="Older patients" disabled={page + 1 >= pages} onClick={() => turn(1)}><ArrowRight /></button>
        </p>
      </div>
      <div className="hs-page-right" aria-live="polite" key={open}>
        <div className="hs-photo">{portrait(p, "stand").map(src => <img key={src} src={src} alt="" />)}</div>
        <div><h3>{p.name}</h3><p>Patient no. {String(r.patient + 1).padStart(4, "0")}</p></div>
        <dl>{facts.map(([k, v]) => v && <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <b className={"hs-stamp " + r.state.split(" ")[0].toLowerCase()}>{r.state}</b>
      </div>
    </section>
  );
}
