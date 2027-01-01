import { useEffect, useRef, useState, type CSSProperties } from "react";
import { recordAnswer } from "../stats";
import { bump } from "../achievements/engine";
import { solve } from "../wallet";
import { popReward } from "../rewardPop";
import { setVolumes, volumes } from "../sound";
import {
  Pause,
  Play,
  ArrowLeft,
  ArrowRight,
  X,
  Minus,
  Plus,
  Flag,
  Volume2,
  Gamepad2,
} from "lucide-react";
import { loadArt, type Art } from "./assets";
import { provider, type Order } from "./questions";
import { allLectures, LecturePicker, NoQuestions, useHasQuestions } from "./LecturePicker";
import { Session, obstacles, pickups, trackRules } from "./session";
import { AudioBus } from "./audio";
import { render } from "./render";
import { rearStates, type RearState } from "../sprites/deskRush";
import type { Character } from "../sprites/engine";
import MarkStrip from "../qbook/MarkStrip";
import "./rush.css";
import { Portrait } from "../avatar/Portrait";
import { loadLook } from "../avatar/colors";
import { tr } from "../i18n";
import { trf } from "../hospital/words";
const developer =
  import.meta.env.DEV && new URLSearchParams(location.search).has("rushDev");
const maxQuestions = 100;
// How a question gate is answered; "both" picks one of the two at random for every gate.
const answerStyles = {
  lanes: { label: tr("Run into it"), about: tr("The question shows while you run: steer into the lane with the right answer.") },
  stop: { label: tr("Stop and solve"), about: tr("The run stops at each question. Take your time, then run on.") },
  both: { label: tr("Both"), about: tr("A mix: some questions stop the run, others you answer by running into a lane.") },
};
type Style = keyof typeof answerStyles;
function Game({ exit }: { exit: () => void }) {
  // The runner is the player's own doctor from Profile.
  const [gender] = useState<Character>(() => loadLook(localStorage).gender === "female" ? "Female" : "Male");
  const [audio] = useState(() => new AudioBus()),
    [art, loaded] = useState<Art>(),
    [error, fail] = useState(false);
  const [ids, lectures] = useState(allLectures),
    [count, setCount] = useState(10),
    [order, setOrder] = useState<Order>("book"),
    [style, setStyle] = useState<Style>("both");
  const [reduced, reduce] = useState(
    matchMedia("(prefers-reduced-motion:reduce)").matches,
  );
  const amount = (n: number) => setCount(Math.min(maxQuestions, Math.max(1, Math.round(n) || 1)));
  const make = () => {
    const session: Session = new Session(provider.deck(ids, count, order), (s, b) => {
      // The session emits "correct"/"wrong" once per answered question: count it for Study statistics and Revenge Mode.
      if (s === "correct" || s === "wrong") {
        const c = session.deck[session.answers.length - 1]?.citations[0];
        recordAnswer(localStorage, s === "correct", c && `${c.lectureId}:${c.passageId}`);
        if (s === "correct") {
          bump(localStorage, "rush.right");
          const paid = c && solve(localStorage, `${c.lectureId}:${c.passageId}`);
          if (paid) {
            session.xp += paid.xp; session.coins += paid.coins;
            // Over the pressed answer, or over the lane that was run into.
            const button = document.querySelectorAll(".rush .answers button")[session.answers.at(-1)!],
              w = canvas.current!.getBoundingClientRect();
            popReward(paid, button?.getBoundingClientRect() ?? { left: w.left + w.width * (0.5 + session.lane * 0.2), width: 0, top: w.top + w.height * 0.55 }, () => audio.play("coin"));
          }
        }
      }
      audio.play(s, b);
    });
    session.mixed = style === "both";
    session.laneMode = style === "lanes" || (session.mixed && Math.random() < 0.5);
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
  }, [art, g, reduced, debug, setup]);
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
        <Volume2 /> {tr("Sound & motion")}
      </summary>
      {(["music", "sfx"] as const).map((k) => (
        <label key={k}>
          {tr(k === "music" ? "Music" : "Sound effects")}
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
        {tr("Reduce motion")}
      </label>
    </details>
  );
  const source = (i: number) => {
    const s = g.deck[i].citations[0];
    return s.lectureId;
  };
  function icon(name: string) {
    return <img decoding="async" data-token={name} src={art!.images[name].src} alt={name} />;
  }
  return (
    <dialog
      ref={dialog}
      className={"rush " + (setup ? "config " : "") + (reduced ? "still" : "")}
      aria-label={tr("Desk Rush")}
      onCancel={(e) => {
        e.preventDefault();
        escape();
      }}
    >
      {!art ? (
        <article>
          {error
            ? tr("Could not preload artwork. Reopen to retry.")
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
                  {tr("DESK")} <em>{tr("RUSH")}</em>
                </h1>
              </div>
            ) : (
              <>
                <div className="hud">
                  <div>
                    <div className={"row hearts" + (g.hits ? " hurt" : "")} key={g.hits} aria-label={trf("{n} lives", { n: g.lives })}>
                      {[1, 2, 3].map((i) => (
                        <span
                          key={i}
                          className={g.lostHeart === i && g.lives < i ? "lost" : ""}
                          style={{ opacity: g.lives >= i ? 1 : 0.22 }}
                        >
                          {icon("heart")}
                        </span>
                      ))}
                    </div>
                    <b>
                      {trf("{n}× Combo · Best {best}", { n: g.combo, best: g.best })}
                    </b>
                  </div>
                  <div className="route">
                    <b>
                      {trf("{d} m · {i}/{count} answered · {c} correct", { d: Math.floor(g.distance), i: g.index, count, c: g.correct })}
                    </b>
                    <progress value={g.index} max={count} />
                  </div>
                  <div>
                    <div className="row">
                      <button title={tr("Pause game")} onClick={() => pause(true)}>
                        <Pause />
                      </button>
                    </div>
                    <b>
                      {g.shield && (
                        <span className="shield-live">
                          {icon("shield")} {tr("Shield active")}{" "}
                        </span>
                      )}
                      {g.boost > 0 ? trf("Boost {n}s", { n: g.boost.toFixed(1) }) : ""}
                    </b>
                  </div>
                </div>
                <small className="picked" aria-hidden="true">{icon("coin")}{g.picked}</small>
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
              <div className="setup-head">
                <Portrait className="setup-face" crop="face" />
                <div>
                  <small className="cyan">{tr("Session setup")}</small>
                  <h2>{tr("Set up your run")}</h2>
                  <p>{tr("You run as your own doctor")}</p>
                </div>
                <button title={tr("Close")} onClick={exit}>
                  <X />
                </button>
              </div>
              <div className="setup-body">
                <fieldset className="setup-box">
                  <legend>{tr("Questions")}</legend>
                  <div className="setup-stepper">
                    <button aria-label={tr("Fewer questions")} disabled={count <= 1} onClick={() => amount(count - 1)}><Minus /></button>
                    <input type="number" min={1} max={maxQuestions} value={count} aria-label={tr("Number of questions")} onChange={(e) => amount(+e.target.value)} onFocus={(e) => e.target.select()} />
                    <button aria-label={tr("More questions")} disabled={count >= maxQuestions} onClick={() => amount(count + 1)}><Plus /></button>
                  </div>
                  <input type="range" min={1} max={maxQuestions} value={count} aria-label={tr("Number of questions")} style={{ "--fill": `${((count - 1) / (maxQuestions - 1)) * 100}%` } as CSSProperties} onChange={(e) => amount(+e.target.value)} />
                  <div className="setup-chips">
                    {[5, 10, 20, 30, 50, 100].map((n) => (
                      <button key={n} aria-pressed={count === n} onClick={() => amount(n)}>{n}</button>
                    ))}
                  </div>
                </fieldset>
                <LecturePicker picked={ids} pick={lectures} />
                <fieldset className="setup-box">
                  <legend>{tr("How you answer")}</legend>
                  <div className="setup-chips three">
                    {(Object.keys(answerStyles) as Style[]).map((k) => (
                      <button key={k} aria-pressed={style === k} onClick={() => setStyle(k)}>{tr(answerStyles[k].label)}</button>
                    ))}
                  </div>
                  <p className="setup-hint">{tr(answerStyles[style].about)}</p>
                </fieldset>
                <fieldset className="setup-box">
                  <legend>{tr("Question order")}</legend>
                  <div className="setup-chips two">
                    <button aria-pressed={order === "book"} onClick={() => setOrder("book")}>{tr("Book order")}</button>
                    <button aria-pressed={order === "random"} onClick={() => setOrder("random")}>{tr("Random")}</button>
                  </div>
                </fieldset>
                <div className="setup-box">{settings}</div>
              </div>
              <footer className="setup-foot">
                <p>{tr("No time limit. Questions repeat if the lectures have fewer.")}</p>
                <button className="action" disabled={!ids.length} onClick={again}>
                  {tr("Prepare run")} <ArrowRight />
                </button>
              </footer>
            </section>
          ) : (
            <>
              {g.laneMode && p === "running" && g.z >= trackRules.laneQuestionAt && g.deck[g.index] && (
                <div className={"lane-question" + (g.deck[g.index].mark ? " marked " + g.deck[g.index].mark!.level : "")} role="status">
                  <MarkStrip mark={g.deck[g.index].mark} />
                  <small>{trf("Question {i} / {count} · steer into the right answer", { i: g.index + 1, count })}</small>
                  <h2>{g.deck[g.index].stem}</h2>
                </div>
              )}
              {!g.paused && ["countdown", "victory", "defeat"].includes(p) && (
                <div className="count">
                  {p === "countdown"
                    ? g.age >= 3
                      ? tr("GO!")
                      : 3 - Math.floor(g.age)
                    : g.won
                      ? tr("Victory")
                      : tr("Game Over")}
                </div>
              )}
              {(g.paused ||
                ["ready", "question", "feedback", "results"].includes(p)) && (
                <div className="veil">
                  <article key={g.paused ? "paused" : p} className={!g.paused && p === "question" && q.mark ? "marked " + q.mark.level : undefined}>
                    {g.paused ? (
                      <>
                        <h2>{tr("Paused")}</h2>
                        {settings}
                        <button className="action" onClick={() => pause(false)}>
                          {tr("Resume")}
                        </button>
                        <button onClick={exit}>
                          {tr("End run & return to Game Arena")}
                        </button>
                      </>
                    ) : p === "ready" ? (
                      <>
                        <small>{trf("Desk Rush · {count} gates", { count })}</small>
                        <h2>{tr("Ready to run?")}</h2>
                        <p>
                          {tr("Use A / D, arrow keys or swipe to collect items. Dodge desk obstacles and follow the coin trails. Gates marked ? bring a medical question.")}{" "}
                          {tr(answerStyles[style].about)}
                        </p>
                        <p>{tr("Three hearts · One shield absorbs one hit · Esc to pause")}</p>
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
                        <MarkStrip mark={q.mark} />
                        <div className="split">
                          <small className="cyan">
                            {trf("Question gate {i} / {count}", { i: g.index + 1, count })}
                          </small>
                          <button
                            title={tr("Pause question")}
                            onClick={() => pause(true)}
                          >
                            <Pause />
                          </button>
                        </div>
                        <h2>{q.stem}</h2>
                        <p>{source(g.index)} · {tr("Take your time")}</p>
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
                            ? trf("Correct · {n}× combo", { n: g.combo })
                            : g.protectedHit
                              ? tr("Shield absorbed the hit")
                              : tr("One heart lost")}
                        </small>
                        <h2>{q.choices[q.correct]}</h2>
                        <p className="q-why">{q.explanation}</p>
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
                        <small>{tr("Session results")}</small>
                        <h2>
                          <Flag />
                          {g.won ? tr("Desk cleared!") : tr("Game Over")}
                        </h2>
                        <p>
                          {g.won
                            ? tr("You reached the final gate.")
                            : tr("Review the explanations and try another run.")}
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
                              {tr(k)}
                              <strong>{v}</strong>
                            </div>
                          ))}
                        </div>
                        {g.correct > 0 && !g.xp && <p className="result-reward">{tr("No XP: you solved all these questions before")}</p>}
                        <button onClick={() => mistakes(!review)}>
                          {trf(review ? "Hide mistakes ({n})" : "Review mistakes ({n})", { n: g.index - g.correct })}
                        </button>
                        {review &&
                          g.answers.map((a, i) => {
                            const t = g.deck[i];
                            return a === t.correct ? null : (
                              <div key={i}>
                                <b>{t.stem}</b>
                                <p>{tr("Your answer")} · {t.choices[a]}</p>
                                <b className="cyan">{t.choices[t.correct]}</b>
                                <p className="q-why">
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
  const has = useHasQuestions();
  return (
    <>
      <article className="arena">
        <small className="cyan">{tr("Medical arcade · Playable demo")}</small>
        <h2 dir="ltr">
          {tr("DESK")} <em>{tr("RUSH")}</em>
        </h2>
        <p>
          {tr("Run across the study desk. Clear each obstacle with a medical question.")}
        </p>
        {open && !has ? <NoQuestions /> : <button className="action" onClick={() => show(true)}>
          <Gamepad2 />
          {tr("Play Desk Rush")}
        </button>}
      </article>
      {open && has && <Game exit={() => show(false)} />}
    </>
  );
}
