import { createPortal } from "react-dom";
import { useEffect, useRef, useState } from "react";
import { FlaskConical, Pause, Play, Square } from "lucide-react";
import { useTimer } from "../demo";
import {
  milestones,
  readSamples,
  storeSample,
  type Sample,
  type StudySession,
} from "./samples";
import { machineLayers } from "./calibration";
import "./focus.css";

const art = (name: string) => "/focus/" + name + ".webp";
export function FocusLaboratory({ target }: { target: HTMLElement | null }) {
  const [subject, subjectSet] = useState("Cardiology"),
    [topic, topicSet] = useState("Cardiac Cycle"),
    [minutes, duration] = useState("90");
  const [session, setSession] = useState<StudySession | null>(null),
    [samples, list] = useState<Sample[]>([]),
    [last, completed] = useState<Sample | null>(null),
    [notice, notify] = useState(""),
    [pending, retry] = useState<Sample | null>(null);
  const [stage, stageSet] = useState("idle"),
    [page, pageSet] = useState(0),
    [selected, select] = useState<Sample | null>(null),
    [door, doorSet] = useState(true);
  const transition = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const rpm = useRef<HTMLOutputElement>(null);
  const chamber = useRef<HTMLDivElement>(null);
  const rotor = useRef<HTMLDivElement>(null);
  const speed = useRef(0),
    angle = useRef(0);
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
      pageSet(0);
      doorSet(true);
      stageSet("braking");

    }
    setSession(null);
  });
  useEffect(() => {
    refresh();
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, []);
  useEffect(() => {
    return () => clearTimeout(transition.current);
  }, []);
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
    stageSet("loading");
    angle.current = 0;
    transition.current = setTimeout(() => closeLid(() => timer.start(+minutes * 60000, 0)), 1050);
  }
  function closeLid(begin: () => void) {
    stageSet("closing");
    transition.current = setTimeout(() => {
      stageSet("running");
      begin();
    }, 800);
  }
  function pauseOrResume() {
    if (stage === "paused") closeLid(timer.toggle);
    if (stage === "running") {
      timer.toggle();
      stageSet("pausing");
    }
  }
  function stop() {
    clearTimeout(transition.current);
    stageSet("braking");

    timer.reset(0);
    setSession(null);
    completed(null);
    notify("Session stopped.");
  }
  const time =
    (!active || stage === "loading" || (stage === "closing" && !timer.running && timer.remaining === timer.total)) && timer.phase === 0 && valid
      ? String(+minutes).padStart(2, "0") + ":00"
      : timer.time;
  useEffect(() => {

    let id = 0,
      prev = performance.now();
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    function frame(now: number) {
      const dt = (now - prev) / 1000;
      prev = now;
      const goal = stage === "running" && active && timer.running ? 440 : 0;
      speed.current +=
        Math.sign(goal - speed.current) *
        Math.min(Math.abs(goal - speed.current), 280 * dt);
      if (rpm.current) rpm.current.textContent = Math.round(speed.current / 440 * 5200).toLocaleString("en-US");
      angle.current = (angle.current + dt * speed.current) % 360;
      if (rotor.current)
        rotor.current.style.transform =
          "rotate(" + (reduced ? 0 : angle.current) + "deg)";
      const radians = (reduced ? 0 : angle.current) * Math.PI / 180;
      chamber.current?.style.setProperty("--slot-x", String(Math.sin(radians)));
      chamber.current?.style.setProperty("--slot-y", String(Math.cos(radians)));
      if (!speed.current && (stage === "braking" || stage === "pausing")) {
        stageSet("opening");
        transition.current = setTimeout(() => {
          if (active) stageSet("paused");
          else if (last) {
            stageSet("reveal");
            transition.current = setTimeout(() => {
              stageSet("transfer");
              transition.current = setTimeout(() => stageSet("idle"), 850);
            }, 1250);
          } else stageSet("idle");
        }, 800);
        return;
      }
      id = requestAnimationFrame(frame);
    }
    id = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(id);
  }, [target, active, timer.running, stage, last]);
  useEffect(() => {
    if (
      stage !== "transfer" ||
      !target ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const src = target.querySelector<HTMLElement>(".specimen .rotor-vial"),
      dest = target.querySelector(".stored");
    if (!src || !dest) return;
    const a = src.getBoundingClientRect(),
      b = dest.getBoundingClientRect();
    const img = src.cloneNode(true) as HTMLElement;
    Object.assign(img.style, {
      position: "fixed",
      left: a.left + a.width / 2 + "px",
      top: a.top + "px",
      height: a.height + "px",
      width: a.width + "px",
      pointerEvents: "none",
      zIndex: "10",
    });
    target.append(img);
    const dx = b.left + b.width / 2 - a.left - a.width / 2,
      dy = b.top - a.top;
    const animation = img.animate(
      [
        { transform: "translate(-50%,0)" },
        { transform: "translate(-50%,-32px)", offset: 0.2 },
        {
          transform: "translate(calc(-50% + " + dx + "px)," + dy + "px)",
          opacity: 0.2,
        },
      ],
      { duration: 820, easing: "ease-in-out" },
    );
    return () => {
      animation.cancel();
      img.remove();
    };
  }, [stage, target]);
  const locked = stage !== "idle",
    stages = ["whole", "quarter", "half", "threequarter", "full"],
    level = progress * 4;
  const tube = (
    <span className="tube-stack">
      {stages.map((n, i) => (
        <img
          key={n}
          src={art(n)}
          alt=""
          style={{
            opacity: i === 0 ? 1 : Math.max(0, Math.min(1, level - i + 1)),
          }}
        />
      ))}
    </span>
  );
  const slice = samples.slice(page * 6, page * 6 + 6);
  function toggle() {
    if (active) pauseOrResume();
    else if (!locked && timer.phase === 1)
      timer.toggle();
    else if (!locked && !active) start();
  }
  return (
    <>
      <div className="clock row">
        <a href="#focus-lab" title="Focus Lab">
          <FlaskConical />
        </a>
        <select
          aria-label="Timer mode"
          disabled={locked || active}
          value={timer.phase}
          onChange={(e) => timer.reset(+e.target.value)}
        >
          <option value={0}>Focus</option>
          <option value={1}>Break</option>
        </select>
        <b role="timer">{time}</b>
        <button
          aria-label={timer.running ? "Pause timer" : "Start or resume timer"}
          onClick={toggle}
        >
          {timer.running ? <Pause /> : <Play />}
        </button>
        <button
          aria-label="Reset timer"
          disabled={stage === "transfer" || stage === "braking"}
          onClick={stop}
        >
          <Square />
        </button>
      </div>
      {target &&
        createPortal(
          <section className="benchlab">
            <div className="bl-title">
              <FlaskConical />
              <h2>Focus Laboratory</h2>
              <small>Study simulation</small>
            </div>
            <div className="bl-grid">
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
              </section>
              <div
                className={"bl-machine " + stage + (active ? " occupied" : "")}
              >
                <div ref={chamber} className="bl-body" data-spinning={active && timer.running}>
                  <img className="base" src={art("body")} alt="Centrifuge" />
                  <div className="bl-ellipse" style={machineLayers.rotor}>
                    <div ref={rotor} className="bl-wheel">
                      <img src={art("rotor")} alt="" />
                    </div>
                  </div>
                  {(active || ["braking", "opening", "reveal", "transfer"].includes(stage)) &&
                    [1, -1].map(side => <div key={side} className={"slot-tube " + (side === 1 ? "specimen" : "balance")} style={{ "--side": side } as React.CSSProperties}>
                      <span className="rotor-vial">
                        <img src={side === -1 ? art("tube") : "/focus/tube_whole_blood_v2.png"} alt={side === -1 ? "Balancing tube" : "Study sample"} />
                        {side === 1 && progress > 0 && <img className="plasma-layer" src="/focus/tube_whole_blood_v2.png" alt="" style={{clipPath: `inset(36% 0 ${64 - 33 * progress}% 0)`}} />}
                      </span>
                    </div>)}
                  <img className="lid" style={machineLayers.lid} src={art("lid")} alt="" />
                  <div className="screen" style={machineLayers.clock} title={status}><b>{time}</b></div>
                  <span className="lcd-mode" style={machineLayers.mode}>{timer.phase ? "BREAK TIME" : "FOCUS TIME"}</span>
                  <output ref={rpm} aria-label="Simulated RPM" aria-live="off" className="machine-rpm" style={machineLayers.rpm}>0</output>
                  <div className="keys" style={machineLayers.controls}>
                    {["Start", "Pause / Resume", "Stop"].map((n, i) => (
                      <button
                        key={n}
                        title={n}
                        aria-label={n}
                        disabled={
                          i === 0
                            ? locked || !!pending || !valid
                            : i === 1
                              ? stage !== "running" && stage !== "paused"
                              : !active
                        }
                        onClick={[start, pauseOrResume, stop][i]}
                      />
                    ))}
                  </div>
                </div>
              </div>
              <section className="bl-progress">
                <h3>Separation progress</h3>
                <div className="bl-tube">
                  {active || last ? (
                    tube
                  ) : (
                    <img src={art("tube")} alt="Empty sample tube" />
                  )}
                  <div>
                    <b>Plasma</b>
                    <p>≈ 55%</p>
                    <b>Buffy coat</b>
                    <p>&lt; 1%</p>
                    <b>Red blood cells</b>
                    <p>≈ 45%</p>
                  </div>
                </div>
                <progress value={progress} max={1} />
                <strong>{Math.floor(progress * 100)}%</strong>
              </section>
              <section className="bl-store">
                <h3>Sample cabinet · {samples.length}</h3>
                <div className={"cab " + (door ? "opened" : "")}>
                  <div className="rack">
                    <img className="rack-frame" src={art("rack")} alt="" />
                  {slice.map((s, i) => (
                    <button
                      key={s.id}
                      className="stored"
                      disabled={!door}
                      title={s.topic}
                      aria-label={"Inspect " + s.id}
                      style={{ "--slot": i } as React.CSSProperties}
                      onClick={() => select(s)}
                    >
                      <img src={art("sample")} alt="" />
                    </button>
                  ))}
                  </div>
                  <img className="door" src={art("door")} alt="" />
                </div>
                <button onClick={() => doorSet(!door)}>
                  {door ? "Close" : "Open"} cabinet
                </button>
                <div className="split">
                  <button disabled={!page} onClick={() => pageSet(page - 1)}>
                    Previous
                  </button>
                  <button
                    disabled={(page + 1) * 6 >= samples.length}
                    onClick={() => pageSet(page + 1)}
                  >
                    Next
                  </button>
                </div>
                {selected && (
                  <div className="detail">
                    <img src={art("label")} alt="" />
                    <b>
                      {selected.subject} · {selected.topic}
                    </b>
                    <p>
                      {selected.minutes} min ·{" "}
                      {new Date(selected.completedAt).toLocaleDateString()}
                    </p>
                    <small>{selected.id}</small>
                    <button onClick={() => select(null)}>Close details</button>
                  </div>
                )}
              </section>
            </div>
            <div className="bl-foot">
              <p role="status">{notice || "Laboratory achievements"}</p>
              {pending && (
                <button onClick={() => save(pending)}>Retry save</button>
              )}
              {milestones.map((n) => (
                <span key={n}>
                  {samples.length >= n ? "✓" : "◇"} {n} samples
                </span>
              ))}
            </div>
          </section>,
          target,
        )}
    </>
  );
}

