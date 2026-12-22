import { useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { readSamples } from "../focus/samples";
import { readHistory, type Outcome } from "./care";
import { person, portrait } from "./people";
import { keepWard } from "./share";
import { tr } from "../i18n";
import { shortDate as day, shown, trf } from "./words";

const PER_PAGE = 8, MIN_PAGES = 5;

/** The book of every patient the student has had, newest first; the one in the ward now is on top. */
export default function Archive({ visiting }: { visiting?: Outcome[] } = {}) {
  const [records] = useState(() => {
    // Another student's shared archive (migration 0031): their past patients only, read as saved.
    if (visiting) return visiting.map(o => ({ ...o, state: o.died ? "Died" : "Recovered" })).reverse();
    const c = keepWard(localStorage, readSamples(localStorage).map(s => s.completedAt), Date.now()), w = c.ward;
    const now: Outcome & { state: string } = {
      patient: w.patient, since: w.since, who: w.who, end: c.end ?? Date.now(), died: c.died, cares: c.done, absent: c.absent,
      blood: c.transfused || undefined, potions: w.potions?.length, state: c.died ? "Died" : c.complete ? "Recovered" : "In care",
    };
    return [now, ...readHistory(localStorage).map(o => ({ ...o, state: o.died ? "Died" : "Recovered" })).reverse()];
  });
  const [page, setPage] = useState(0), [open, setOpen] = useState(0), pages = Math.max(MIN_PAGES, Math.ceil((records.length + 1) / PER_PAGE)); // there is always an empty line left to fill
  const turn = (by: number) => { setPage(page + by); setOpen((page + by) * PER_PAGE); };
  const blank = PER_PAGE - records.slice(page * PER_PAGE, (page + 1) * PER_PAGE).length;
  const r = records[open] ?? records[0], p = shown(person(r)), stay = Math.round((new Date(r.end).setHours(0, 0, 0, 0) - new Date(r.since).setHours(0, 0, 0, 0)) / 86_400_000) + 1;
  const given = [r.blood && tr("Blood transfusion"), r.potions && (r.potions > 1 ? trf("{n} potions", { n: r.potions }) : tr("Potion"))].filter(Boolean).join(tr(", "));
  const facts: [string, string | undefined][] = [
    ["Age", String(p.age)], ["Blood type", p.blood], ["Diagnosis", p.illness], ["Admitted", day(r.since)],
    [r.died ? "Date of death" : "Went home", r.state === "In care" ? tr("Still in care") : day(r.end)], ["Days in hospital", String(stay)],
    ["Care days", r.cares === undefined ? undefined : String(r.cares)], ["Absent days", r.absent === undefined ? undefined : String(r.absent)],
    ["Treatment", given || (r.cares === undefined ? undefined : tr("Focus sessions"))],
  ];
  return (
    <section className="hs-book" aria-label={tr("Patient archive")}>
      <div className="hs-page-left">
        <h3>{tr(visiting ? "Patients" : "My patients")}</h3>
        <ol start={page * PER_PAGE + 1}>
          {records.slice(page * PER_PAGE, (page + 1) * PER_PAGE).map((o, i) => {
            const at = page * PER_PAGE + i;
            return (
              <li key={`${o.patient}-${o.since}`}>
                <button type="button" aria-pressed={at === open} onClick={() => setOpen(at)}><span>{shown(person(o)).name}</span><small className={o.state.split(" ")[0].toLowerCase()}>{tr(o.state)}</small></button>
              </li>
            );
          })}
          {Array.from({ length: blank }, (_, i) => <li key={"blank" + i} className="blank" aria-hidden="true" />)}
        </ol>
        <p className="hs-turn">
          <button type="button" aria-label={tr("Newer patients")} disabled={!page} onClick={() => turn(-1)}><ArrowLeft /></button>
          <span>{trf("Page {n} of {of}", { n: page + 1, of: pages })}</span>
          <button type="button" aria-label={tr("Older patients")} disabled={page + 1 >= pages} onClick={() => turn(1)}><ArrowRight /></button>
        </p>
      </div>
      <div className="hs-page-right" aria-live="polite" key={open}>
        {!records[open] ? <p className="hs-blank">{tr("No patient on this page yet.")}</p> : <>
        <div className="hs-photo">{portrait(p, "stand").map(src => <img key={src} src={src} alt="" />)}</div>
        <div><h3>{p.name}</h3><p>{trf("Patient no. {n}", { n: String(r.patient + 1).padStart(4, "0") })}</p></div>
        <dl>{facts.map(([k, v]) => v && <div key={k}><dt>{tr(k)}</dt><dd><bdi>{v}</bdi></dd></div>)}</dl>
        <b className={"hs-stamp " + r.state.split(" ")[0].toLowerCase()}>{tr(r.state)}</b>
        </>}
      </div>
    </section>
  );
}
