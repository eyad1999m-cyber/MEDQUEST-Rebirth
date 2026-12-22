import { useEffect, useRef, useState } from "react";
import { recordAnswer } from "../stats";
import { bump } from "../achievements/engine";
import { setVolumes, volumes } from "../sound";
import {
  Pause,
  Play,
  ArrowLeft,
  ArrowRight,
  X,
  BookOpen,
  Flag,
  Volume2,
  Gamepad2,
} from "lucide-react";
import { loadArt, type Art } from "./assets";
import { subjects, demo } from "./questions";
import { Session, obstacles, pickups, trackRules } from "./session";
import { AudioBus } from "./audio";
import { render } from "./render";
import { rearStates, type RearState } from "../sprites/deskRush";
import type { Character } from "../sprites/engine";
import "./rush.css";
import { Portrait } from "../avatar/Portrait";
import { tr } from "../i18n";
const developer =
  import.meta.env.DEV && new URLSearchParams(location.search).has("rushDev");
function Game({ exit }: { exit: () => void }) {
  const [audio] = useState(() => new AudioBus()),
    [art, loaded] = useState<Art>(),
    [error, fail] = useState(false);
  const [subject, setSubject] = useState<keyof typeof subjects>("Cardiology"),
    [ids, lectures] = useState(subjects.Cardiology),
    [count, amount] = useState(5),
    [hard, difficulty] = useState(false);
  const [gender, choose] = useState<Character>(
      location.search.includes("Female") ? "Female" : "Male",
    ),
    [reduced, reduce] = useState(
      matchMedia("(prefers-reduced-motion:reduce)").matches,
    );
  const make = () => {
    const session: Session = new Session(demo.deck(ids, count, hard), (s, b) => {
      // The session emits "correct"/"wrong" once per answered question: count it for Study statistics and Revenge Mode.
      if (s === "correct" || s === "wrong") {
        const c = session.deck[session.answers.length - 1]?.citations[0];
        recordAnswer(localStorage, s === "correct", c && `${c.lectureId}:${c.passageId}`);
        if (s === "correct") bump(localStorage, "rush.right");
      }
      audio.play(s, b);
    });
    session.mixed = true;
    session.laneMode = Math.random() < 0.5;
    return session;
  };
  const [g, reset] = useState(make),
    [setup, configure] = useState(!developer),
    [review, mistakes] = useState(false),
    [debug, boxes] = useState(false);
  const [, refresh] = useState(0),
    canvas = useRef<HTMLCanvasElement>(null),
    dialog = useRef<HTMLDialogElement>(null),
    touch = useRef<{ id: number; x: number; y: number } | null>(null),
    fps = useRef(60);
  function again() {
    reset(make());
    configure(false);
    mistakes(false);
  }
  function pause(v: boolean) {
    g.paused = v;
    if (v) audio.pause();
    else audio.unlock();
    refresh((n) => n + 1);
  }
  function escape() {
    if (setup || !art || g.phase === "results") exit();
    else pause(!g.paused);
  }
  useEffect(() => {
    dialog.current!.showModal();
    let alive = true;
    loadArt()
      .then((a) => {
        if (alive) loaded(a);
      })
      .catch(() => fail(true));
    return () => {
      alive = false;
      audio.dispose();
    };
  }, []);
  useEffect(() => {
    if (!art) return;
    let last = performance.now(),
      id: number,
      ui = 0;
    function tick(t: number) {
      const dt = Math.min(0.05, Math.max(0, (t - last) / 1000));
      last = t;
      if (dt) fps.current = 0.9 * fps.current + 0.1 / dt;
      if (!setup) g.tick(dt);
      if (canvas.current)
        render(canvas.current, art!, g, gender, reduced, debug);
      if (t > ui) {
        refresh((n) => n + 1);
        ui = t + 50;
      }
      id = requestAnimationFrame(tick);
    }
    function blur() {
      if (!setup && g.phase !== "results") pause(true);
    }
    window.addEventListener("blur", blur);
    id = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener("blur", blur);
    };
  }, [art, g, gender, reduced, debug, setup]);
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (e.code === "Escape") {
        e.preventDefault();
        if (!e.repeat) escape();
        return;
      }
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        e.repeat
      )
        return;
      const dir = ["KeyA", "ArrowLeft"].includes(e.code)
        ? -1
        : ["KeyD", "ArrowRight"].includes(e.code)
          ? 1
          : 0;
      if (dir && g.changeLane) {
        e.preventDefault();
        g.move(dir);
      }
    }
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, [g, setup, art]);
  const p = g.phase,
    q = g.deck[p === "question" ? g.index : Math.max(0, g.index - 1)];
  const settings = (
    <details>
      <summary>
        <Volume2 /> Sound & motion
      </summary>
      {(["music", "sfx"] as const).map((k) => (
        <label key={k}>
          {k === "music" ? "Music" : "Sound effects"}
          <input
            type="range"
            min="0"
            max="1"
            step=".01"
            defaultValue={volumes()[k === "sfx" ? "effects" : "music"]}
            onChange={(e) => setVolumes({ ...volumes(), [k === "sfx" ? "effects" : "music"]: +e.target.value })}
          />
        </label>
      ))}
      <label>
        <input
          type="checkbox"
          checked={reduced}
          onChange={(e) => reduce(e.target.checked)}
        />{" "}
        Reduce motion
      </label>
    </details>
  );
  const doctor = (
    <select
      aria-label={tr("Doctor")}
      value={gender}
      onChange={(e) => choose(e.target.value as Character)}
    >
      <option value="Male">{tr("Male")}</option>
      <option value="Female">{tr("Female")}</option>
    </select>
  );
  const source = (i: number) => {
    const s = g.deck[i].citations[0];
    return "Sample · " + s.lectureId + " · p. " + s.page;
  };
  function icon(name: string) {
    return <img data-token={name} src={art!.images[name].src} alt={name} />;
  }
  return (
    <dialog
      ref={dialog}
      className={"rush " + (setup ? "config " : "") + (reduced ? "still" : "")}
      aria-label="Desk Rush"
      onCancel={(e) => {
        e.preventDefault();
        escape();
      }}
    >
      {!art ? (
        <article>
          {error
            ? "Could not preload artwork. Reopen to retry."
            : tr("Preparing Desk Rush…")}
          <button onClick={exit}>{tr("Close")}</button>
        </article>
      ) : (
        <>
          <div
            className="world"
            onPointerDown={(e) => {
              if (
                !g.changeLane ||
                !e.isPrimary ||
                (e.target as HTMLElement).closest("button")
              )
                return;
              touch.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerCancel={() => (touch.current = null)}
            onPointerUp={(e) => {
              const start = touch.current;
              touch.current = null;
              if (!start || start.id !== e.pointerId || !g.changeLane) return;
              const dx = e.clientX - start.x,
                dy = e.clientY - start.y;
              if (
                Math.abs(dx) >=
                  Math.max(
                    24,
                    Math.min(48, e.currentTarget.clientWidth * 0.055),
                  ) &&
                Math.abs(dx) > 1.25 * Math.abs(dy)
              )
                g.move(Math.sign(dx));
            }}
          >
            <canvas ref={canvas} />
            {setup ? (
              <div className="rush-logo">
                <small>MEDQUEST ARCADE</small>
                <h1 dir="ltr">
                  DESK <em>{tr("RUSH")}</em>
                </h1>
              </div>
            ) : (
              <>
                <div className="hud">
                  <div>
                    <div className="row hearts" aria-label={g.lives + " lives"}>
                      {[1, 2, 3].map((i) => (
                        <span
                          key={i}
                          style={{ opacity: g.lives >= i ? 1 : 0.22 }}
                        >
                          {icon("heart")}
                        </span>
                      ))}
                    </div>
                    <b>
                      {g.combo}× Combo · Best {g.best}
                    </b>
                  </div>
                  <div className="route">
                    <b>
                      {Math.floor(g.distance)} m · {g.index}/{count} answered ·{" "}
                      {g.correct} correct
                    </b>
                    <progress value={g.index} max={count} />
                  </div>
                  <div>
                    <div className="row">
                      <b className="row gold" key={"c" + g.coins}>
                        {icon("coin")}
                        {g.coins}
                      </b>
                      <b className="row cyan" key={"x" + g.xp}>
                        {icon("xp")}
                        {g.xp}
                      </b>
                      <button title={tr("Pause game")} onClick={() => pause(true)}>
                        <Pause />
                      </button>
                    </div>
                    <b>
                      {g.shield && (
                        <span className="shield-live">
                          {icon("shield")} Shield active{" "}
                        </span>
                      )}
                      {g.boost > 0 ? "Boost " + g.boost.toFixed(1) + "s" : ""}
                    </b>
                  </div>
                </div>
                {p === "running" && (
                  <div className="steer split">
                    <button
                      title={tr("Move left")}
                      disabled={!g.changeLane || g.lane === -1}
                      onClick={() => g.move(-1)}
                    >
                      <ArrowLeft />
                    </button>
                    {g.z >= 0.79 && <b>{g.laneMode ? tr("Run into your answer") : tr("Question ahead")}</b>}
                    <button
                      title={tr("Move right")}
                      disabled={!g.changeLane || g.lane === 1}
                      onClick={() => g.move(1)}
                    >
                      <ArrowRight />
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
          {setup ? (
            <section className="setup">
              <div className="split">
                <small className="cyan">{tr("Session setup")}</small>
                <button title={tr("Close")} onClick={exit}>
                  <X />
                </button>
              </div>
              <h2>{tr("Choose your lectures")}</h2>
              <p>{tr("Demo medical questions · No time limit")}</p>
              <label>
                {tr("Subject")}
                <select
                  value={subject}
                  onChange={(e) => {
                    const s = e.target.value as typeof subject;
                    setSubject(s);
                    lectures(subjects[s]);
                  }}
                >
                  {Object.keys(subjects).map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <div>
                {subjects[subject].map((x) => (
                  <label className="source-choice" key={x}>
                    <input
                      type="checkbox"
                      checked={ids.includes(x)}
                      onChange={() =>
                        lectures(
                          ids.includes(x)
                            ? ids.filter((i) => i !== x)
                            : [...ids, x],
                        )
                      }
                    />
                    <BookOpen />
                    {x}
                  </label>
                ))}
              </div>
              <div className="row">
                <label>
                  {tr("Questions")}
                  <select
                    value={count}
                    onChange={(e) => amount(+e.target.value)}
                  >
                    {[1, 3, 5, 7, 10].map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                </label>
                <label>
                  {tr("Difficulty")}
                  <select
                    value={+hard}
                    onChange={(e) => difficulty(!!+e.target.value)}
                  >
                    <option value="0">{tr("Recall first")}</option>
                    <option value="1">{tr("Applied first")}</option>
                  </select>
                </label>
              </div>
              <label>Doctor{doctor}</label>
              {settings}
              <p>
                Temporary rear artwork. Short sample decks repeat. Rewards are
                session-only.
              </p>
              <button className="action" disabled={!ids.length} onClick={again}>
                {tr("Prepare run")} <ArrowRight />
              </button>
            </section>
          ) : (
            <>
              {g.laneMode && p === "running" && g.z >= trackRules.laneQuestionAt && g.deck[g.index] && (
                <div className="lane-question" role="status">
                  <small>Question {g.index + 1} / {count} · steer into the right answer</small>
                  <h2>{g.deck[g.index].stem}</h2>
                </div>
              )}
              {!g.paused && ["countdown", "victory", "defeat"].includes(p) && (
                <div className="count">
                  {p === "countdown"
                    ? g.age >= 3
                      ? "GO!"
                      : 3 - Math.floor(g.age)
                    : g.won
                      ? "Victory"
                      : tr("Game Over")}
                </div>
              )}
              {(g.paused ||
                ["ready", "question", "feedback", "results"].includes(p)) && (
                <div className="veil">
                  <article key={g.paused ? "paused" : p}>
                    {g.paused ? (
                      <>
                        <h2>{tr("Paused")}</h2>
                        {settings}
                        <button className="action" onClick={() => pause(false)}>
                          {tr("Resume")}
                        </button>
                        <button onClick={exit}>
                          End run & return to Game Arena
                        </button>
                      </>
                    ) : p === "ready" ? (
                      <>
                        <small>Desk Rush · {count} gates</small>
                        <h2>{tr("Ready to run?")}</h2>
                        <p>
                          Use A / D, arrow keys or swipe to collect items. Dodge
                          desk obstacles and follow the coin trails. Gates
                          marked ? bring a medical question. Some stop the run so you
                          choose; others show the question in slow motion with an
                          answer over each lane, so run into the right one.
                        </p>
                        <p>
                          Three hearts · One shield absorbs one hit · Esc to
                          pause
                        </p>
                        <button
                          className="action"
                          onClick={() => {
                            audio.unlock();
                            g.start();
                          }}
                        >
                          <Play />
                          {tr("Start run")}
                        </button>
                        <button onClick={() => configure(true)}>
                          {tr("Edit setup")}
                        </button>
                      </>
                    ) : p === "question" ? (
                      <>
                        <div className="split">
                          <small className="cyan">
                            Question gate {g.index + 1} / {count}
                          </small>
                          <button
                            title={tr("Pause question")}
                            onClick={() => pause(true)}
                          >
                            <Pause />
                          </button>
                        </div>
                        <h2>{q.stem}</h2>
                        <p>{source(g.index)} · Take your time</p>
                        <div className="answers">
                          {q.choices.map((s, i) => (
                            <button key={i} onClick={() => g.answer(i)}>
                              <b>{"ABCD"[i]}</b>
                              {s}
                            </button>
                          ))}
                        </div>
                      </>
                    ) : p === "feedback" ? (
                      <>
                        <small className={g.ok ? "cyan" : "gold"}>
                          {g.ok
                            ? "Correct · " + g.combo + "× combo"
                            : g.protectedHit
                              ? tr("Shield absorbed the hit")
                              : tr("One heart lost")}
                        </small>
                        <h2>{q.choices[q.correct]}</h2>
                        <p>{q.explanation}</p>
                        <p>{source(g.index - 1)}</p>
                        <button className="action" onClick={() => g.next()}>
                          {!g.lives || g.index === count
                            ? tr("Finish run")
                            : tr("Continue")}
                          <ArrowRight />
                        </button>
                      </>
                    ) : (
                      <>
                        <Portrait />
                        <small>{tr("Session results · Demo rewards")}</small>
                        <h2>
                          <Flag />
                          {g.won ? tr("Desk cleared!") : tr("Game Over")}
                        </h2>
                        <p>
                          {g.won
                            ? tr("You reached the final gate.")
                            : "Review the explanations and try another run."}
                        </p>
                        <div className="results">
                          {Object.entries({
                            Score: g.score,
                            Accuracy:
                              Math.round(
                                (100 * g.correct) / Math.max(1, g.index),
                              ) + "%",
                            Answered: g.index,
                            Correct: g.correct,
                            Incorrect: g.index - g.correct,
                            Distance: Math.floor(g.distance) + " m",
                            "Best combo": g.best,
                            XP: g.xp,
                            Coins: g.coins,
                            Duration: Math.round(g.elapsed) + " s",
                          }).map(([k, v]) => (
                            <div key={k}>
                              {k}
                              <strong>{v}</strong>
                            </div>
                          ))}
                        </div>
                        <button onClick={() => mistakes(!review)}>
                          {review ? "Hide" : tr("Review")} mistakes (
                          {g.index - g.correct})
                        </button>
                        {review &&
                          g.answers.map((a, i) => {
                            const t = g.deck[i];
                            return a === t.correct ? null : (
                              <div key={i}>
                                <b>{t.stem}</b>
                                <p>Your answer · {t.choices[a]}</p>
                                <b className="cyan">{t.choices[t.correct]}</b>
                                <p>
                                  {t.explanation} · {source(i)}
                                </p>
                              </div>
                            );
                          })}
                        <button className="action" onClick={again}>
                          {tr("Play Again")}
                        </button>
                        <button onClick={exit}>{tr("Return to Game Arena")}</button>
                      </>
                    )}
                  </article>
                </div>
              )}
              {developer && (
                <details className="dev">
                  <summary>Developer · {Math.round(fps.current)} FPS</summary>
                  {doctor}
                  <select
                    aria-label={tr("Test animation")}
                    defaultValue=""
                    onChange={(e) => {
                      const pose = e.target.value as RearState;
                      pause(false);
                      g.set("running");
                      g.z = 0;
                      g.animate(pose);
                      if (pose === "Victory" || pose === "Defeat")
                        g.finish(pose === "Victory");
                      e.target.value = "";
                    }}
                  >
                    <option disabled value="">
                      {tr("Test transition")}
                    </option>
                    {rearStates.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                  <select
                    aria-label={tr("Spawn obstacle")}
                    onChange={(e) => {
                      g.spawn();
                      const kind = e.target.value;
                      if (
                        kind === "books" ||
                        kind === "crate" ||
                        kind === "ruler" ||
                        kind === "desk"
                      ) {
                        g.normals[0].kind = kind;
                        g.normals[0].lanes = [g.lane];
                      } else
                        g.gate.lanes.fill(
                          kind === "barrier" ? "barrier" : "bar",
                        );
                      g.set("running");
                      g.animate("Rear Run");
                    }}
                  >
                    {obstacles.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                  {pickups.map((kind) => (
                    <button
                      key={kind}
                      onClick={() =>
                        Object.assign(g.items[0], {
                          kind,
                          at: g.z + 0.05,
                          x: g.lane,
                          used: false,
                        })
                      }
                    >
                      {kind}
                    </button>
                  ))}
                  <label>
                    {tr("Speed")}
                    <input
                      type="range"
                      min=".5"
                      max="6"
                      step=".5"
                      defaultValue="1"
                      onChange={(e) => (g.speed = +e.target.value)}
                    />
                  </label>
                  {Object.entries({
                    Boxes: (): void => boxes(!debug),
                    Correct: () => g.answer(q.correct),
                    Wrong: () => g.answer((q.correct + 1) % 4),
                    Protect: () => g.collect("shield"),
                    Break: () => {
                      g.shield = false;
                      g.effect("break");
                    },
                    Heal: (): void => {
                      g.lives = 3;
                    },
                    Reset: again,
                  }).map(([k, f]) => (
                    <button key={k} onClick={f}>
                      {k}
                    </button>
                  ))}
                </details>
              )}
            </>
          )}
        </>
      )}
    </dialog>
  );
}
export default function Arena() {
  const [open, show] = useState(
    developer ||
      location.pathname === "/desk-rush" ||
      location.search.includes("play=desk-rush"),
  );
  return (
    <>
      <article className="arena">
        <small className="cyan">{tr("Medical arcade · Playable demo")}</small>
        <h2 dir="ltr">
          DESK <em>{tr("RUSH")}</em>
        </h2>
        <p>
          {tr("Run across the study desk. Clear each obstacle with a medical question.")}
        </p>
        <button className="action" onClick={() => show(true)}>
          <Gamepad2 />
          {tr("Play Desk Rush")}
        </button>
      </article>
      {open && <Game exit={() => show(false)} />}
    </>
  );
}
