import { useEffect, useState } from "react";
import { readSamples } from "../focus/samples";
import { care, LENGTHS, readWard, writeWard, type Condition } from "./care";
import "./hospital.css";

const art = (name: string) => `/hospital/${name}.webp`;
const completed = () => { try { return readSamples(localStorage).map(s => s.completedAt); } catch { return []; } };
function left(ms: number) {
  const m = Math.max(0, Math.ceil(ms / 60000)), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60);
  return d ? `${d}d ${h}h` : `${h}h ${m % 60}m`;
}
const tone: Record<Condition, string> = { Critical: "bad", Weak: "warn", Stable: "ok", Improving: "good", Recovered: "good" };

export default function Hospital() {
  const [now, setNow] = useState(Date.now),
    [times, setTimes] = useState(completed),
    [ward, setWard] = useState(() => readWard(localStorage));
  useEffect(() => {
    const refresh = () => { setTimes(completed()); setNow(Date.now()); };
    window.addEventListener("storage", refresh);
    const tick = setInterval(refresh, 60000); // keeps the Care Timer and the day current
    return () => { window.removeEventListener("storage", refresh); clearInterval(tick); };
  }, []);
  const c = care(ward, times, now), p = c.patient, she = p.sex === "female";
  useEffect(() => writeWard(localStorage, c.ward), [c.ward.patient, c.ward.since, c.ward.length]);

  const [title, text] = c.complete
    ? ["Ready to go home", `${p.first} recovered after ${c.length} care days. Your next patient arrives tomorrow.`]
    : c.caredToday
      ? ["Today's care is logged", "The focus session is done. Come back tomorrow to continue care."]
      : c.previous
        ? ["New patient", `${c.previous.first} completed the care cycle. ${p.first} arrived and starts the first day with you.`]
        : c.condition === "Critical" || c.condition === "Weak"
          ? ["Needs care now", `A focus session today helps ${p.first} recover. Missed days lower the condition, but ${p.first} will wait for you.`]
          : c.done === c.length - 1
            ? [`Last care day with ${p.first}`, "Finish today's focus session to complete the care cycle and receive the next patient."]
            : ["Needs care with a focus session", "Start a focus session to log today's care."];
  const asleep = c.caredToday && !she; // only the male art has closed eyes

  return (
    <article className="hospital">
      <div className="hs-scene" role="img" aria-label={`${p.name} resting in a hospital bed`}>
        {["floor", "wall_left", "wall_right", "bed"].map(k => <img key={k} className={`hs-${k}`} src={art(k)} alt="" />)}
        <img className="hs-patient" src={art(`${p.sex}_${asleep ? "asleep" : "awake"}`)} alt="" />
        {!asleep && !she && <img className="hs-patient hs-eyes" src={art("male_asleep")} alt="" />}
        <img className="hs-blanket" src={art("blanket")} alt="" />
        <img className="hs-blanket hs-chest" src={art("chest")} alt="" />
        <img className="hs-rails" src={art("rails")} alt="" />
      </div>
      <section className="hs-card" aria-live="polite">
        <h3>{p.name}</h3>
        <h2>{title}</h2>
        <p className="hs-status">
          <span className={"hs-condition " + tone[c.condition]}>{c.condition}</span>
          <span>Care day {c.done} of {c.length}</span>
        </p>
        <ol className="hs-days" aria-hidden="true">
          {Array.from({ length: c.length }, (_, i) => <li key={i} className={i < c.done ? "done" : i === c.done && !c.complete ? "today" : ""} />)}
        </ol>
        {c.declineAt !== null && (
          <p className="hs-timer">Care timer <b>{left(c.declineAt - now)}</b> <small>until the condition drops</small></p>
        )}
        <p>{text}</p>
        {!c.caredToday && !c.complete && <a className="hs-action" href="#focus-lab">Start the timer</a>}
        <details className="hs-settings">
          <summary>Care settings</summary>
          <label>Care days per patient
            <select value={c.length} onChange={e => setWard({ ...c.ward, length: +e.target.value })}>
              {LENGTHS.map(n => <option key={n} value={n}>{n} days</option>)}
            </select>
          </label>
        </details>
      </section>
    </article>
  );
}
