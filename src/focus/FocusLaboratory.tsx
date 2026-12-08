import { useEffect, useRef, useState } from "react";
import { FlaskConical, Pause, Play, Square, X } from "lucide-react";
import { useTimer } from "../demo";
import {
  milestones,
  readSamples,
  storeSample,
  type Sample,
  type StudySession,
} from "./samples";
import "./focus.css";

const art = (name: string) => "/focus/" + name + ".webp";
export function FocusLaboratory() {
  const [open, show] = useState(false),
    [subject, subjectSet] = useState("Cardiology"),
    [topic, topicSet] = useState("Cardiac Cycle"),
    [minutes, duration] = useState("90");
  const [session, setSession] = useState<StudySession | null>(null),
    [samples, list] = useState<Sample[]>([]),
    [last, completed] = useState<Sample | null>(null),
    [notice, notify] = useState(""),
    [pending, retry] = useState<Sample | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  function refresh() {
    try {
      list(readSamples(localStorage));
    } catch {
      notify("Local sample storage is unavailable.");
    }
  }
  function save(s: Sample) {
    try {
      storeSample(localStorage, s);
      list(readSamples(localStorage));
      retry(null);
      notify("Sample stored.");
    } catch {
      retry(s);
      notify("Local storage unavailable. Retry before closing this tab.");
    }
  }
  const timer = useTimer((phase, date) => {
    if (!phase && session) {
      const sample = { ...session, completedAt: date };
      completed(sample);
      save(sample);
    }
    setSession(null);
  });
  useEffect(() => {
    refresh();
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, []);
  useEffect(() => {
    if (open) dialog.current?.showModal();
  }, [open]);
  const active = !!session,
    progress = active
      ? Math.min(1, Math.max(0, 1 - timer.remaining / timer.total))
      : last
        ? 1
        : 0;
  const status = active
    ? timer.running
      ? "Separating"
      : "Paused"
    : last
      ? "Sample complete"
      : "Ready";
  const valid =
    subject.trim() &&
    topic.trim() &&
    Number.isInteger(+minutes) &&
    +minutes >= 1 &&
    +minutes <= 720;
  function start() {
    if (!valid || pending) return;
    const id =
      "FL-" +
      Array.from(crypto.getRandomValues(new Uint32Array(2)), (n) =>
        n.toString(16).padStart(8, "0"),
      )
        .join("")
        .toUpperCase();
    setSession({
      id,
      subject: subject.trim(),
      topic: topic.trim(),
      minutes: +minutes,
    });
    completed(null);
    notify("");
    timer.start(+minutes * 60000, 0);
  }
  function stop() {
    timer.reset(0);
    setSession(null);
    completed(null);
    notify("Session stopped.");
  }
  const time =
    !active && timer.phase === 0 && valid
      ? String(+minutes).padStart(2, "0") + ":00"
      : timer.time;
  return (
    <>
      <button
        className="fl-launch"
        aria-label={"Open Focus Laboratory, " + time}
        onClick={() => show(true)}
      >
        <img src={art("body")} alt="" />
        <span>Focus Lab</span>
        <b role="timer">{time}</b>
      </button>
      {open && (
        <dialog
          className="focus-lab"
          ref={dialog}
          aria-label="Focus Laboratory"
          onClose={() => show(false)}
        >
          <div className="split fl-heading">
            <div>
              <small>MEDQUEST · Study workspace</small>
              <h2>Focus Laboratory</h2>
            </div>
            <button
              aria-label="Close laboratory"
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
          </div>
          <div className="fl-layout">
            <div className="fl-scene">
              <span className="fl-tag">{status} · Study simulation</span>
              <div className={"fl-machine " + (active ? "sealed" : "")}>
                <img className="fl-body" src={art("body")} alt="Centrifuge" />
                <div className="fl-well">
                  <img
                    className={active ? "spinning" : ""}
                    style={{
                      animationPlayState: timer.running ? "running" : "paused",
                    }}
                    src={art("rotor")}
                    alt=""
                  />
                </div>
                <img className="fl-lid" src={art("lid")} alt="" />
                <div className="fl-display">
                  <small>{timer.phase ? "Break" : "Focus"}</small>
                  <strong>{time}</strong>
                </div>
              </div>
              <div className="fl-separation">
                <div className="fl-vial">
                  <div className="fl-liquid">
                    <i style={{ height: progress * 56 + "%" }} />
                  </div>
                  <img src={art("tube")} alt="Simulated blood separation" />
                </div>
                <div>
                  <small>Separation</small>
                  <b>{Math.floor(progress * 100)}%</b>
                </div>
              </div>
            </div>
            <section className="fl-panel">
              <h3>Study session</h3>
              <label>
                Subject
                <input
                  list="focus-subjects"
                  maxLength={80}
                  disabled={active}
                  value={subject}
                  onChange={(e) => subjectSet(e.target.value)}
                />
              </label>
              <datalist id="focus-subjects">
                {["Cardiology", "Anatomy", "Pharmacology", "Pathology"].map(
                  (x) => (
                    <option key={x}>{x}</option>
                  ),
                )}
              </datalist>
              <label>
                Topic
                <input
                  maxLength={120}
                  disabled={active}
                  value={topic}
                  onChange={(e) => topicSet(e.target.value)}
                />
              </label>
              <label>
                Duration (minutes)
                <input
                  type="number"
                  min="1"
                  max="720"
                  step="1"
                  disabled={active}
                  value={minutes}
                  onChange={(e) => duration(e.target.value)}
                />
              </label>
              <div className="row">
                {active ? (
                  <>
                    <button className="action" onClick={timer.toggle}>
                      {timer.running ? <Pause /> : <Play />}
                      {timer.running ? "Pause" : "Resume"}
                    </button>
                    <button onClick={stop}>
                      <Square />
                      Stop
                    </button>
                  </>
                ) : (
                  <button
                    disabled={!valid || !!pending}
                    className="action"
                    onClick={start}
                  >
                    <Play />
                    Start study
                  </button>
                )}
              </div>
              {!active && (
                <button
                  className="fl-break"
                  onClick={() => {
                    if (!timer.phase) {
                      timer.start(1200000, 1);
                    } else timer.toggle();
                  }}
                >
                  {timer.phase
                    ? timer.running
                      ? "Pause break"
                      : "Start / resume break"
                    : "Start 20-minute break"}
                </button>
              )}
              {!!timer.phase && !active && (
                <button onClick={() => timer.reset(0)}>End break</button>
              )}
              <p role="status">{notice}</p>
              {pending && (
                <button onClick={() => save(pending)}>
                  Retry saving sample
                </button>
              )}
            </section>
          </div>
          <div className="fl-collection">
            <h3>
              <FlaskConical /> Sample cabinet <b>{samples.length}</b>
            </h3>
            <div className="fl-awards">
              {milestones.map((n) => (
                <span className={samples.length >= n ? "earned" : ""} key={n}>
                  {n === 1 && <img src={art("badge")} alt="" />}
                  {n} {n === 1 ? "sample" : "samples"} ·{" "}
                  {samples.length >= n ? "Unlocked" : "Locked"}
                </span>
              ))}
            </div>
            {samples.length === 0 ? (
              <p>Finish a focus session to store your first sample.</p>
            ) : (
              <ul>
                {samples.map((s) => (
                  <li key={s.id}>
                    <img src={art("sample")} alt="" />
                    <div>
                      <strong>
                        {s.subject} · {s.topic}
                      </strong>
                      <p>
                        {s.minutes} min ·{" "}
                        {new Date(s.completedAt).toLocaleDateString()} · {s.id}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </dialog>
      )}
    </>
  );
}
