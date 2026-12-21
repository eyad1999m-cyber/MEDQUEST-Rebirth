import { useEffect, useRef, useState } from "react";
import { markUsed, readSamples, readUsed } from "../focus/samples";
import { care, LENGTHS, logOutcome, nextPatient, readWard, TRANSFUSION_MINUTES, transfusionTubes, visit, writeWard, type Condition } from "./care";
import { useBalance } from "../ui";
import HospitalMap from "./HospitalMap";
import "./hospital.css";
import { tr } from "../i18n";

const art = (name: string) => `/hospital/${name}.webp`;
const sessions = () => { try { return readSamples(localStorage); } catch { return []; } };
function left(ms: number) {
  const m = Math.max(0, Math.ceil(ms / 60000)), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60);
  return d ? `${d}d ${h}h` : `${h}h ${m % 60}m`;
}
const tone: Record<Condition, string> = { Died: "bad", Critical: "bad", Weak: "warn", Tired: "ok", Healthy: "good", Recovered: "good" };
/** What the patient says when tapped, and (before today's visit) the message the patient sends. */
const says: Record<Condition, [reply: string, call: string]> = {
  Healthy: ["I'm fine now, doctor. You can get back to your work.", "Good morning, doctor. Tap me to check in."],
  Tired: ["I feel a bit tired, doctor. Please don't stay away too long.", "Doctor? I missed you yesterday. I feel tired."],
  Weak: ["I'm getting weak, doctor. A focus session would really help me.", "Doctor, I'm getting weak. Please come and see me."],
  Critical: ["Doctor, I'm in a bad way. Please don't leave me today.", "Doctor, please come. One more day without you and I won't make it."],
  Recovered: ["Thank you, doctor! I'm ready to go home.", "Doctor, I'm all better. Come say goodbye."],
  Died: ["", ""],
};

export default function Hospital() {
  const [tab, setTab] = useState<"room" | "map">("room"), coins = useBalance();
  return (
    <div className="hs-page">
      <div className="hs-tabs" role="tablist">
        <button role="tab" aria-selected={tab === "room"} onClick={() => setTab("room")}>{tr("Patient room")}</button>
        <button role="tab" aria-selected={tab === "map"} onClick={() => setTab("map")}>{tr("Hospital")}</button>
      </div>
      {tab === "room" ? <PatientRoom /> : <HospitalMap coins={coins} sessions={sessions} openRoom={() => setTab("room")} />}
    </div>
  );
}

function PatientRoom() {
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
  const [tag, setTag] = useState(false), [awake, setAwake] = useState(false), sleep = useRef(0);
  const checkIn = () => {
    setWard(visit(c.ward, Date.now())); setNow(Date.now());
    setAwake(true); clearTimeout(sleep.current);
    sleep.current = window.setTimeout(() => setAwake(false), 7000); // eyes close again after the message
  };
  useEffect(() => () => clearTimeout(sleep.current), []);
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
  useEffect(() => {
    const prev = readWard(localStorage);
    if (prev && prev.patient !== c.ward.patient) logOutcome(localStorage, prev, done.map(s => s.completedAt), Date.now());
    writeWard(localStorage, c.ward);
  }, [c.ward.patient, c.ward.since, c.ward.length, c.ward.transfusion, c.ward.visits?.length]);

  const [title, text] = c.complete
    ? ["Ready to go home", `${p.first} recovered after ${c.length} care days. Your next patient arrives tomorrow.`]
    : c.died
      ? [`${p.first} died`, `${p.first} went too many days without a visit. Receive a new patient, and visit every day to keep the blood level up.`]
    : !c.visitedToday
      ? [`Visit ${p.first} today`, `Tap ${p.first} to check in, or finish a focus session. Each day without a visit lowers the blood level by 25%.`]
    : c.caredToday
      ? ["Today's care is logged", "The focus session is done. Come back tomorrow to continue care."]
      : c.previous
        ? ["New patient", `${c.previous.first} ${c.ward.lost ? "did not make it" : "completed the care cycle"}. ${p.first} arrived and starts the first day with you.`]
        : c.condition === "Critical" || c.condition === "Weak"
          ? ["Needs care now", `A focus session today gives ${p.first} back 25% blood.`]
          : c.done === c.length - 1
            ? [`Last care day with ${p.first}`, "Finish today's focus session to complete the care cycle and receive the next patient."]
            : ["Needs care with a focus session", "Start a focus session to log today's care."];
  const asleep = !she && (c.died || !awake); // eyes closed until tapped; only the male art has closed eyes
  const bubble = c.died ? "" : awake ? says[c.condition][0] : c.visitedToday ? "" : says[c.condition][1];
  const fill = flowing ? 100 : c.blood; // the bag shows the blood level

  return (
    <article className="hospital">
      <div className={`hs-scene blood-${c.blood}` + (awake ? " awake" : "")} role="group" aria-label={`${p.name} in a hospital bed, blood level ${c.blood}%`}>
        {["floor", "wall_left", "wall_right", "bed"].map(k => <img key={k} className={`hs-${k}`} src={art(k)} alt="" />)}
        <img className="hs-patient" src={art(`${p.sex}_${asleep ? "asleep" : "awake"}`)} alt="" />
        {!asleep && !she && <img className="hs-patient hs-eyes" src={art("male_asleep")} alt="" />}
        <img className="hs-blanket" src={art("blanket")} alt="" />
        <img className="hs-blanket hs-chest" src={art("chest")} alt="" />
        <img className="hs-rails" src={art("rails")} alt="" />
        <svg className={"hs-line" + (flowing ? " flowing" : "")} viewBox="0 0 1803 1352" aria-hidden="true">
          <path className="hs-stand" d="M1405 300 V860 M1335 880 L1405 860 L1475 880 M1405 860 L1405 905 M1360 300 H1450" />
          <rect className="hs-bag" x="1365" y="305" width="80" height="120" rx="22" />
          <rect className="hs-blood" x="1373" y={417 - 87 * Math.max(fill, 10) / 100} width="64" height={87 * Math.max(fill, 10) / 100} rx="16" />
          <path className="hs-tube" d="M1405 425 C1400 580 1240 560 1150 680 S1030 770 1000 760" />
        </svg>
        {!c.died && <button type="button" className="hs-patient-button" onClick={checkIn}>Check on {p.first}</button>}
        {bubble && <p key={bubble} className={"hs-bubble " + tone[c.condition]} role="status">{bubble}</p>}
        <button type="button" className="hs-bag-button" aria-expanded={tag} aria-controls="hs-tag"
          onClick={() => setTag(!tag)}>{tr("Blood line")}</button>
        {tag && (
          <section id="hs-tag" className="hs-tag" aria-label={tr("Blood line card")}>
            <h4>Blood line · {p.first}</h4>
            <dl>
              <dt>{tr("Condition")}</dt><dd><span className={"hs-condition " + tone[c.condition]}>{c.condition}</span></dd>
              <dt>{tr("Blood")}</dt><dd>{c.blood}%</dd>
              <dt>{tr("Missed days")}</dt><dd>{c.missed ? `${c.missed} in a row` : "None"}</dd>
              <dt>{tr("Care")}</dt><dd>Day {c.done} of {c.length}</dd>
              <dt>{tr("Transfusion")}</dt><dd>{transfusionText}</dd>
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
        <div className={`hs-blood-bar blood-${c.blood}`} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={c.blood} aria-label={tr("Blood level")}>
          <i style={{ width: c.blood + "%" }} /><b>{c.blood}%</b>
        </div>
        <ol className="hs-days" aria-hidden="true">
          {Array.from({ length: c.length }, (_, i) => <li key={i} className={i < c.done ? "done" : i === c.done && !c.complete ? "today" : ""} />)}
        </ol>
        {c.declineAt !== null && (
          <p className="hs-timer">{tr("Visit timer")} <b>{left(c.declineAt - now)}</b> <small>{c.blood > 25 ? `until the blood drops to ${c.blood - 25}%` : `until ${p.first} dies`}</small></p>
        )}
        <p>{text}</p>
        {c.died
          ? <button type="button" className="hs-action" onClick={() => { setWard(nextPatient(c.ward, Date.now())); setNow(Date.now()); }}>{tr("Receive a new patient")}</button>
          : !c.caredToday && !c.complete && <a className="hs-action" href="#focus-lab">{tr("Start the timer")}</a>}
        {tubes && (
          <div className="hs-medicine">
            <b>{tr("Blood transfusion")}</b>
            <progress value={Math.min(tubes.minutes, TRANSFUSION_MINUTES)} max={TRANSFUSION_MINUTES} aria-label={tr("Study time for a transfusion")} />
            <button type="button" onClick={transfuse} disabled={!tubes.enough}>
              {tubes.enough ? `Give transfusion · ${tubes.ids.length} tubes` : `Today's samples: ${tubes.minutes} of ${TRANSFUSION_MINUTES} min`}
            </button>
            <small>{tubes.enough
              ? "Gives back 25% blood and forgives the missed days. The tubes move to \"Used for transfusion\" in Focus Lab."
              : `You are back after a missed day. Sample tubes from today that add up to ${TRANSFUSION_MINUTES / 60} hours of study can be given as a transfusion.`}</small>
          </div>
        )}
        {c.transfused && !c.complete && <p className="hs-medicine"><small>{tr("Transfusion given. Studying is still what completes care days.")}</small></p>}
        <details className="hs-settings">
          <summary>{tr("Care settings")}</summary>
          <label>{tr("Care days per patient")}
            <select value={c.length} onChange={e => setWard({ ...c.ward, length: +e.target.value })}>
              {LENGTHS.map(n => <option key={n} value={n}>{n} days</option>)}
            </select>
          </label>
        </details>
      </section>
    </article>
  );
}
