import { useEffect, useState } from "react";
import { markUsed, readSamples, readUsed } from "../focus/samples";
import { care, LENGTHS, readWard, TRANSFUSION_MINUTES, transfusionTubes, writeWard, type Condition } from "./care";
import "./hospital.css";

const art = (name: string) => `/hospital/${name}.webp`;
const sessions = () => { try { return readSamples(localStorage); } catch { return []; } };
function left(ms: number) {
  const m = Math.max(0, Math.ceil(ms / 60000)), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60);
  return d ? `${d}d ${h}h` : `${h}h ${m % 60}m`;
}
const tone: Record<Condition, string> = { Critical: "bad", Weak: "warn", Stable: "ok", Improving: "good", Recovered: "good" };

export default function Hospital() {
  const [now, setNow] = useState(Date.now),
    [done, setDone] = useState(sessions),
    [ward, setWard] = useState(() => readWard(localStorage));
  useEffect(() => {
    const refresh = () => { setDone(sessions()); setNow(Date.now()); };
    window.addEventListener("storage", refresh);
    const tick = setInterval(refresh, 60000); // keeps the Care Timer and the day current
    return () => { window.removeEventListener("storage", refresh); clearInterval(tick); };
  }, []);
  const c = care(ward, done.map(s => s.completedAt), now), p = c.patient, she = p.sex === "female";
  const [tag, setTag] = useState(false);
  const tubes = c.canTransfuse ? transfusionTubes(done, readUsed(localStorage), now) : null;
  const transfuse = () => {
    if (!tubes?.enough) return;
    markUsed(localStorage, tubes.ids, p.name, Date.now());
    window.dispatchEvent(new Event("storage")); // Focus Lab stays mounted; this takes the tubes out of its cabinet
    setWard({ ...c.ward, transfusion: Date.now() });
    setNow(Date.now());
  };
  const flowing = c.transfused && c.ward.transfusion! >= new Date(now).setHours(0, 0, 0, 0); // blood runs on the day it was given
  const transfusionText = c.transfused
    ? `Given on ${new Date(c.ward.transfusion!).toLocaleDateString()}. One transfusion per patient.`
    : c.canTransfuse
      ? `Available today: ${tubes!.minutes} of ${TRANSFUSION_MINUTES} min from today's samples.`
      : c.complete ? "Not needed: the care cycle is complete."
        : "Opens on a day you come back after missing a day.";
  useEffect(() => writeWard(localStorage, c.ward), [c.ward.patient, c.ward.since, c.ward.length, c.ward.transfusion]);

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
        <svg className={"hs-line" + (flowing ? " flowing" : "")} viewBox="0 0 1803 1352" aria-hidden="true">
          <path className="hs-stand" d="M1405 300 V860 M1335 880 L1405 860 L1475 880 M1405 860 L1405 905 M1360 300 H1450" />
          <rect className="hs-bag" x="1365" y="305" width="80" height="120" rx="22" />
          <rect className="hs-blood" x="1373" y={flowing ? 330 : 400} width="64" height={flowing ? 87 : 17} rx="16" />
          <path className="hs-tube" d="M1405 425 C1400 580 1240 560 1150 680 S1030 770 1000 760" />
        </svg>
        <button type="button" className="hs-bag-button" aria-expanded={tag} aria-controls="hs-tag"
          onClick={() => setTag(!tag)}>Blood line</button>
        {tag && (
          <section id="hs-tag" className="hs-tag" aria-label="Blood line card">
            <h4>Blood line · {p.first}</h4>
            <dl>
              <dt>Condition</dt><dd><span className={"hs-condition " + tone[c.condition]}>{c.condition}</span></dd>
              <dt>Missed days</dt><dd>{c.missed ? `${c.missed} in a row` : "None"}</dd>
              <dt>Care</dt><dd>Day {c.done} of {c.length}</dd>
              <dt>Transfusion</dt><dd>{transfusionText}</dd>
            </dl>
          </section>
        )}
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
        {tubes && (
          <div className="hs-medicine">
            <b>Blood transfusion</b>
            <progress value={Math.min(tubes.minutes, TRANSFUSION_MINUTES)} max={TRANSFUSION_MINUTES} aria-label="Study time for a transfusion" />
            <button type="button" onClick={transfuse} disabled={!tubes.enough}>
              {tubes.enough ? `Give transfusion · ${tubes.ids.length} tubes` : `Today's samples: ${tubes.minutes} of ${TRANSFUSION_MINUTES} min`}
            </button>
            <small>{tubes.enough
              ? "Lifts the condition one step and forgives the missed days. The tubes move to \"Used for transfusion\" in Focus Lab."
              : `You are back after a missed day. Sample tubes from today that add up to ${TRANSFUSION_MINUTES / 60} hours of study can be given as a transfusion.`}</small>
          </div>
        )}
        {c.transfused && !c.complete && <p className="hs-medicine"><small>Transfusion given. Studying is still what completes care days.</small></p>}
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
