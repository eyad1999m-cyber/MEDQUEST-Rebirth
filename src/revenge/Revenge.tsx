import { allLectures, LecturePicker, NoQuestions, useHasQuestions } from "../rush/LecturePicker";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowLeft, BookOpenCheck, Check, Sparkles, Volume2, VolumeX } from "lucide-react";
import { question } from "../rush/questions";
import { logActivity, readMisses, recordAnswer } from "../stats";
import { solve } from "../wallet";
import { popReward } from "../rewardPop";
import { recordRestore } from "../battle/achievements";
import { isMuted, play, setMuted, startAmbient } from "../battle/sfx";
import { answer, begin, frameShards, hearts, shardCount, shards, type Run } from "./revenge";
import type { LectureMCQ } from "../sprites/deskRush";
import MarkStrip from "../qbook/MarkStrip";
import "../battle/battle.css";
import "./revenge.css";
import { tr } from "../i18n";
import { trf } from "../hospital/words";

type Setup = { mode: "review" | "solve"; questions: LectureMCQ[] };
const shuffled = <T,>(a: T[]) => a.map((x) => [Math.random(), x] as const).sort((p, q) => p[0] - q[0]).map(([, x]) => x);
const idOf = (q: LectureMCQ) => `${q.citations[0].lectureId}:${q.citations[0].passageId}`;
// Where each shard floats before it is placed: pushed out past the frame along its own direction.
const drift = shards.map(({ center: [x, y] }, i) => {
  const dx = x - 50, dy = y - 50, len = Math.hypot(dx, dy) || 1, side = dx === 0 ? (i % 2 ? 1 : -1) : Math.sign(dx);
  return { x: side * (95 + (i * 23) % 45) + (dx / len) * 20, y: (dy / len) * (45 + (i * 17) % 25), r: (i * 67) % 120 - 60, t: 3 + (i % 4) * 0.6 };
});
const motes = Array.from({ length: 26 }, (_, i) => ({ x: (i * 37) % 100, t: 9 + (i % 5) * 2.5, d: (i * 1.7) % 12, s: 2 + (i % 3) }));
const clip = (s: (typeof shards)[number]) => `polygon(${s.points.map(([x, y]) => `${x.toFixed(2)}% ${y.toFixed(2)}%`).join(",")})`;

export default function Revenge() {
  const [setup, choose] = useState<Setup | null>(null), [round, next] = useState(0), has = useHasQuestions();
  if (!has) return <><a className="battle-leave" href="#game-arena"><ArrowLeft /> {tr("Back")}</a><NoQuestions /></>;
  if (!setup) return <SetupScreen start={(s) => { choose(s); next((r) => r + 1); }} />;
  return setup.mode === "review"
    ? <Review questions={setup.questions} back={() => choose(null)} />
    : <Fragments key={round} questions={setup.questions} again={() => next((r) => r + 1)} change={() => choose(null)} />;
}

function SetupScreen({ start }: { start: (s: Setup) => void }) {
  // Misses whose book was removed (or came from the old built-in samples) have no question to show.
  const [misses] = useState(() => readMisses(localStorage).filter(question)), lectures = (l: string) => misses.filter((m) => m.startsWith(l + ":")).length;
  const [picked, pick] = useState<string[]>(() => allLectures().filter(lectures));
  const chosen = () => misses.filter((m) => picked.some((l) => m.startsWith(l + ":"))).map(question).filter((q): q is LectureMCQ => !!q);
  if (!misses.length) return (
    <section className="revenge-setup" aria-labelledby="revenge-title">
      <a className="battle-leave" href="#game-arena"><ArrowLeft /> {tr("Back")}</a>
      <h2 id="revenge-title">{tr("Revenge Mode")}</h2>
      <p className="setup-note">{tr("No wrong answers yet. Every question you miss in Desk Rush, Monster Battle or Bomb Defusal lands here, ready for revenge.")}</p>
    </section>
  );
  return (
    <section className="revenge-setup" aria-labelledby="revenge-title">
      <a className="battle-leave" href="#game-arena"><ArrowLeft /> {tr("Back")}</a>
      <h2 id="revenge-title">{tr("Revenge Mode")}</h2>
      <p className="setup-note">{trf("{n} questions you got wrong. Answer one right anywhere and it leaves this list.", { n: misses.length })}</p>
      <LecturePicker picked={picked} pick={pick} count={lectures} />
      <div className="revenge-paths">
        <button disabled={!picked.length} onClick={() => start({ mode: "review", questions: chosen() })}>
          <BookOpenCheck /><b>{tr("Review the answers")}</b><small>{tr("Each question solved, with the answer key marked and the explanation.")}</small>
        </button>
        <button disabled={!picked.length} onClick={() => start({ mode: "solve", questions: chosen() })}>
          <Sparkles /><b>{tr("Memory Fragments")}</b><small>{trf("Solve them yourself. Every right answer puts one of {n} glass shards back. {h} hearts.", { n: shardCount, h: hearts })}</small>
        </button>
      </div>
    </section>
  );
}

function Review({ questions, back }: { questions: LectureMCQ[]; back: () => void }) {
  return (
    <section className="revenge-review" aria-labelledby="review-title">
      <div className="row"><h2 id="review-title">{tr("Answer review")}</h2><button className="battle-leave" onClick={back}><ArrowLeft /> {tr("Back")}</button></div>
      {questions.map((q, n) => (
        <article key={idOf(q)} className={"battle-question" + (q.mark ? " marked " + q.mark.level : "")}>
          <MarkStrip mark={q.mark} />
          <small>{q.citations[0].lectureId}</small>
          <p>{n + 1}. {q.stem}</p>
          <div className="battle-choices">
            {q.choices.map((c, i) => <div key={i} className={i === q.correct ? "right key" : ""}>{i === q.correct && <span className="key-badge"><Check /> {tr("Answer key")}</span>}{c}</div>)}
          </div>
          {q.explanation && <p className="revenge-why q-why"><b>{tr("Why:")}</b> {q.explanation}</p>}
        </article>
      ))}
    </section>
  );
}

function Fragments({ questions, again, change }: { questions: LectureMCQ[]; again: () => void; change: () => void }) {
  const [deck] = useState(() => shuffled(questions)), [order] = useState(() => shuffled(shards.map((_, i) => i))),
    [run, setRun] = useState<Run>(begin), [index, setIndex] = useState(0), [picked, setPicked] = useState<number | null>(null),
    [crack, setCrack] = useState(0), [paid, setPaid] = useState({ xp: 0, coins: 0 }), [shown, show] = useState(false), [muted, mute] = useState(isMuted);
  const mirror = useRef<HTMLDivElement>(null);
  const q = deck[index % deck.length], placed = new Set(order.slice(0, run.placed));
  useEffect(() => (muted || run.result ? undefined : startAmbient()), [muted, !!run.result]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { ["./revenge/memory-1.webp", "./revenge/shatter.webp", "./revenge/heart-cracked.webp"].forEach((s) => { new Image().src = s; }); }, []);
  useEffect(() => {
    if (!run.result) return;
    if (run.result === "restored") { recordRestore(localStorage); logActivity(localStorage, ["restored"]); }
    const id = setTimeout(() => show(true), run.result === "shattered" ? 2200 : 1200); // let the shatter or the glow play first
    return () => clearTimeout(id);
  }, [run.result]); // eslint-disable-line react-hooks/exhaustive-deps

  function choose(i: number, button: Element) {
    if (run.result || picked !== null) return;
    const ok = i === q.correct, nextRun = answer(run, ok);
    recordAnswer(localStorage, ok, idOf(q));
    const won = ok && solve(localStorage, idOf(q));
    if (won) { setPaid((p) => ({ xp: p.xp + won.xp, coins: p.coins + won.coins })); popReward(won, button.getBoundingClientRect()); }
    if (!ok) {
      setCrack((c) => c + 1);
      if (!matchMedia("(prefers-reduced-motion:reduce)").matches) mirror.current?.animate([{ transform: "none" }, { transform: "translate(-1.2%,.5%)" }, { transform: "translate(1%,-.5%)" }, { transform: "translate(-.6%,.3%)" }, { transform: tr("none") }], 400);
    }
    play(nextRun.result === "shattered" ? "shatter" : nextRun.result === "restored" ? "restore" : ok ? "chime" : "crack");
    setPicked(i); setRun(nextRun);
    setTimeout(() => { setPicked(null); setIndex((n) => n + 1); }, 450);
  }

  const restored = run.result === "restored", shattered = run.result === "shattered";
  return (
    <section className="revenge" aria-label={tr("Memory Fragments")}>
      {!run.result && <button className="battle-leave" onClick={() => { if (!(run.right + run.wrong) || confirm(tr("Leave this round? Your progress in it is lost."))) change(); }}><ArrowLeft /> {tr("Back")}</button>}
      <div className={`revenge-stage${shattered ? " shattered" : ""}${restored ? " restored" : ""}`} style={{ backgroundImage: "url(./revenge/bg.webp)" }}>
        <div className="motes" aria-hidden="true">{motes.map((m, i) => <i key={i} style={{ left: `${m.x}%`, animationDuration: `${m.t}s`, animationDelay: `-${m.d}s`, width: m.s, height: m.s }} />)}</div>
        <div className="mirror" ref={mirror}>
          <div className="mirror-glass" />
          {shards.map((s, i) => {
            const d = drift[i], on = placed.has(i);
            return (
              <div key={i} className={`shard${on ? " placed" : ""}`} style={{ "--x": `${d.x}%`, "--y": `${d.y}%`, "--r": `${d.r}deg`, "--t": `${d.t}s`, "--fx": `${(s.center[0] - 50) * 3}%`, "--fy": `${(s.center[1] - 50) * 3}%` } as CSSProperties}>
                <i style={{ clipPath: clip(s), backgroundImage: "url(./revenge/memory-1.webp)" }} />
              </div>
            );
          })}
          <svg className="seams" viewBox="0 0 100 100" aria-hidden="true">
            {shards.map((s, i) => placed.has(i) && <polygon key={i} points={s.points.map((p) => p.join(",")).join(" ")} />)}
          </svg>
          {shattered
            ? frameShards.map((f, i) => (
              <div key={i} className="frame-piece" style={{ clipPath: clip(f), backgroundImage: "url(./revenge/frame.webp)", "--fx": `${(f.center[0] - 50) * 1.6}%`, "--fy": `${(f.center[1] - 50) * 1.2 + 35}%`, "--r": `${(i * 47) % 90 - 45}deg` } as CSSProperties} />
            ))
            : <div className="mirror-frame" style={{ backgroundImage: "url(./revenge/frame.webp)" }} />}
          {crack > 0 && !shattered && <div key={crack} className="mirror-crack" style={{ backgroundImage: "url(./revenge/shatter.webp)" }} />}
          {shattered && run.placed > 0 && <div className="mirror-shatter" style={{ backgroundImage: "url(./revenge/shatter.webp)" }} />}
        </div>
        <div className="revenge-bar">{tr("Shards")} <bdi>{run.placed}/{shardCount}</bdi></div>
        <div className="revenge-hearts" aria-label={trf("{n} of {max} hearts left", { n: run.hearts, max: hearts })}>
          {Array.from({ length: hearts }, (_, i) => <img decoding="async" key={i} alt="" src={i < run.hearts ? "./revenge/heart.webp" : "./revenge/heart-cracked.webp"} className={i < run.hearts ? "" : "lost"} />)}
        </div>
        <button className="revenge-bar revenge-sound" aria-label={tr(muted ? "Turn sound on" : "Turn sound off")} onClick={() => { setMuted(!muted); mute(!muted); }}>{muted ? <VolumeX /> : <Volume2 />}</button>
        {shown && (
          <div className={`revenge-result ${restored ? "won" : "lost"}`} role="status">
            <h2>{restored ? tr("Memory restored") : tr("You lost")}</h2>
            <p>{restored ? tr("Every shard is back in place.") : tr("The memory shattered. Your shards are gone.")}</p>
            <dl className="result-stats">
              <div><dt>{tr("Shards")}</dt><dd>{run.placed}/{shardCount}</dd></div>
              <div><dt>{tr("Right")}</dt><dd>{run.right}</dd></div>
              <div><dt>{tr("Wrong")}</dt><dd>{run.wrong}</dd></div>
            </dl>
            {run.right > 0 && <p className="result-reward">{paid.xp ? <>+{paid.xp} XP · <span className="gold">{trf("+{n} coins", { n: paid.coins })}</span></> : tr("No XP: you solved these questions before")}</p>}
            <div className="result-actions">
              <button className="action" onClick={again}>{tr(restored ? "Restore another" : "Try again")}</button>
              <button className="result-back" onClick={change}>{tr("Change lectures")}</button>
              <a className="result-back" href="#game-arena">{tr("Back to Game Arena")}</a>
            </div>
          </div>
        )}
      </div>
      {!run.result && (
        <div className={"battle-question" + (q.mark ? " marked " + q.mark.level : "")}>
          <MarkStrip mark={q.mark} />
          <small>{q.citations[0].lectureId}</small>
          <p dir="auto">{q.stem}</p>
          <div className="battle-choices">
            {q.choices.map((c, i) => (
              <button key={`${index}-${i}`} dir="auto" disabled={picked !== null} className={picked === i ? (i === q.correct ? "right" : "wrong") : ""} onClick={(e) => choose(i, e.currentTarget)}>{c}</button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
