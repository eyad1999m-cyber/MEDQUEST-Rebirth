import { useState } from "react";
import { Tome } from "../battle/Book";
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
  const [open, setOpen] = useState(0), pages = Math.max(MIN_PAGES, Math.ceil((records.length + 1) / PER_PAGE)); // there is always an empty line left to fill
  const dir = () => document.documentElement.dir;
  // Even pages list eight names, the page facing each one shows the file of the name picked there.
  const list = (s: number) => {
    const shownHere = records.slice(s * PER_PAGE, (s + 1) * PER_PAGE), picked = pick(s);
    return (
      <div className="tome-page hs-tome" dir={dir()}>
        <h3>{tr(visiting ? "Patients" : "My patients")}</h3>
        <ol start={s * PER_PAGE + 1}>
          {shownHere.map((o, i) => {
            const at = s * PER_PAGE + i;
            return (
              <li key={`${o.patient}-${o.since}`}>
                <button type="button" aria-pressed={at === picked} onClick={() => setOpen(at)}><span>{shown(person(o)).name}</span><small className={o.state.split(" ")[0].toLowerCase()}>{tr(o.state)}</small></button>
              </li>
            );
          })}
          {Array.from({ length: PER_PAGE - shownHere.length }, (_, i) => <li key={"blank" + i} className="blank" aria-hidden="true" />)}
        </ol>
        <small className="tome-no">{s * 2 + 1}</small>
      </div>
    );
  };
  const pick = (s: number) => (Math.floor(open / PER_PAGE) === s ? open : s * PER_PAGE);
  const file = (s: number) => {
    const r = records[pick(s)];
    if (!r) return <div className="tome-page hs-tome" dir={dir()}><p className="tome-blank">{tr("No patient on this page yet.")}</p><small className="tome-no">{s * 2 + 2}</small></div>;
    const p = shown(person(r)), stay = Math.round((new Date(r.end).setHours(0, 0, 0, 0) - new Date(r.since).setHours(0, 0, 0, 0)) / 86_400_000) + 1;
    const given = [r.blood && tr("Blood transfusion"), r.potions && (r.potions > 1 ? trf("{n} potions", { n: r.potions }) : tr("Potion"))].filter(Boolean).join(tr(", "));
    const facts: [string, string | undefined][] = [
      ["Age", String(p.age)], ["Blood type", p.blood], ["Diagnosis", p.illness], ["Admitted", day(r.since)],
      [r.died ? "Date of death" : "Went home", r.state === "In care" ? tr("Still in care") : day(r.end)], ["Days in hospital", String(stay)],
      ["Care days", r.cares === undefined ? undefined : String(r.cares)], ["Absent days", r.absent === undefined ? undefined : String(r.absent)],
      ["Treatment", given || (r.cares === undefined ? undefined : tr("Focus sessions"))],
    ];
    return (
      <div className="tome-page hs-tome" dir={dir()} aria-live="polite">
        <div className="hs-photo">{portrait(p, "stand").map(src => <img decoding="async" key={src} src={src} alt="" />)}</div>
        <h3>{p.name}</h3>
        <p>{trf("Patient no. {n}", { n: String(r.patient + 1).padStart(4, "0") })}</p>
        <b className={"hs-stamp " + r.state.split(" ")[0].toLowerCase()}>{tr(r.state)}</b>
        <dl>{facts.map(([k, v]) => v && <div key={k}><dt>{tr(k)}</dt><dd><bdi>{v}</bdi></dd></div>)}</dl>
        <small className="tome-no">{s * 2 + 2}</small>
      </div>
    );
  };
  return (
    <div className="hs-archive">
      <Tome id="archive-title" title="Patient archive" cover="archive" summary={`${tr(visiting ? "Patients" : "My patients")}: ${records.length}`}
        count={pages * 2} page={(n) => (n % 2 ? file : list)(Math.floor(n / 2))} />
    </div>
  );
}
