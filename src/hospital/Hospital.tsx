import { useEffect, useState } from "react";
import { readSamples } from "../focus/samples";
import { care, CARE_DAYS, readWard, writeWard } from "./care";
import "./hospital.css";

const art = (name: string) => `/hospital/${name}.webp`;
const completed = () => { try { return readSamples(localStorage).map(s => s.completedAt); } catch { return []; } };

export default function Hospital() {
  const [now, setNow] = useState(Date.now),
    [times, setTimes] = useState(completed);
  useEffect(() => {
    const refresh = () => { setTimes(completed()); setNow(Date.now()); };
    window.addEventListener("storage", refresh);
    const tick = setInterval(refresh, 60000); // the day can change while the page is open
    return () => { window.removeEventListener("storage", refresh); clearInterval(tick); };
  }, []);
  const c = care(readWard(localStorage), times, now), p = c.patient, she = p.sex === "female";
  useEffect(() => writeWard(localStorage, c.ward), [c.ward.patient, c.ward.since]);

  const [title, text] = c.caredToday
    ? c.complete
      ? ["Care cycle complete", `${p.first} finished ${CARE_DAYS} days of care. Your next patient arrives tomorrow.`]
      : ["Today's care is logged", "The focus session is done. Come back tomorrow to continue care."]
    : c.previous
      ? ["New patient", `${c.previous.first} completed the care cycle. ${p.first} arrived and starts the first day with you.`]
      : c.day === CARE_DAYS
        ? [`Last care session with ${p.first}`, "Finish today's focus session to complete the care cycle and receive the next patient."]
        : ["Needs care with a focus session", "Today's visit is logged. Start a focus session to log today's care."];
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
        <p className="hs-day">Day {c.day} of {CARE_DAYS}</p>
        <ol className="hs-days" aria-label={`${c.caredToday ? c.day : c.day - 1} of ${CARE_DAYS} care days done`}>
          {Array.from({ length: CARE_DAYS }, (_, i) => <li key={i} className={i < (c.caredToday ? c.day : c.day - 1) ? "done" : i === c.day - 1 ? "today" : ""} />)}
        </ol>
        <p>{text}</p>
        {!c.caredToday && <a className="hs-action" href="#focus-lab">Start the timer</a>}
      </section>
    </article>
  );
}
