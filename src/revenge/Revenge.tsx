import { useEffect, useRef, useState, type CSSProperties } from "react";
import { BookOpenCheck, Check, Sparkles, Volume2, VolumeX } from "lucide-react";
import { question, subjects } from "../rush/questions";
import { logActivity, readMisses, recordAnswer } from "../stats";
import { addCoins, coinsPerFreshWin, solve, xpPerQuestion } from "../wallet";
import { recordRestore } from "../battle/achievements";
import { isMuted, play, setMuted, startAmbient } from "../battle/sfx";
import { answer, begin, frameShards, hearts, shardCount, shards, type Run } from "./revenge";
import type { LectureMCQ } from "../sprites/deskRush";
import "../battle/battle.css";
import "./revenge.css";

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
  const [setup, choose] = useState<Setup | null>(null), [round, next] = useState(0);
  if (!setup) return <SetupScreen start={(s) => { choose(s); next((r) => r + 1); }} />;
  return setup.mode === "review"
    ? <Review questions={setup.questions} back={() => choose(null)} />
    : <Fragments key={round} questions={setup.questions} again={() => next((r) => r + 1)} change={() => choose(null)} />;
}

function SetupScreen({ start }: { start: (s: Setup) => void }) {
  const [misses] = useState(() => readMisses(localStorage)), lectures = (l: string) => misses.filter((m) => m.startsWith(l + ":")).length;
  const [picked, pick] = useState<string[]>(() => Object.values(subjects).flat().filter(lectures));
  const toggle = (l: string) => pick((p) => (p.includes(l) ? p.filter((x) => x !== l) : [...p, l]));
  const chosen = () => misses.filter((m) => picked.some((l) => m.startsWith(l + ":"))).map(question).filter((q): q is LectureMCQ => !!q);
  if (!misses.length) return (
    <section className="revenge-setup" aria-labelledby="revenge-title">
      <h2 id="revenge-title">Revenge Mode</h2>
      <p className="setup-note">No wrong answers yet. Every question you miss in Desk Rush, Monster Battle or Bomb Defusal lands here, ready for revenge.</p>
      <a className="result-back" href="#game-arena">Back to Game Arena</a>
    </section>
  );
  return (
    <section className="revenge-setup" aria-labelledby="revenge-title">
      <h2 id="revenge-title">Revenge Mode</h2>
      <p className="setup-note">{misses.length} question{misses.length > 1 ? "s" : ""} you got wrong. Answer one right anywhere and it leaves this list.</p>
      <fieldset className="setup-lectures">
        <legend>Lectures</legend>
        {Object.entries(subjects).map(([subject, ls]) => (
          <div key={subject}>
            <small>{subject}</small>
            {ls.map((l) => <label key={l} className={lectures(l) ? "" : "empty"}><input type="checkbox" disabled={!lectures(l)} checked={picked.includes(l)} onChange={() => toggle(l)} /> {l} <small>({lectures(l)})</small></label>)}
          </div>
        ))}
      </fieldset>
      <div className="revenge-paths">
        <button disabled={!picked.length} onClick={() => start({ mode: "review", questions: chosen() })}>
          <BookOpenCheck /><b>Review the answers</b><small>Each question solved, with the answer key marked and the explanation.</small>
        </button>
        <button disabled={!picked.length} onClick={() => start({ mode: "solve", questions: chosen() })}>
          <Sparkles /><b>Memory Fragments</b><small>Solve them yourself. Every right answer puts one of {shardCount} glass shards back. {hearts} hearts.</small>
        </button>
      </div>
    </section>
  );
}

function Review({ questions, back }: { questions: LectureMCQ[]; back: () => void }) {
  return (
    <section className="revenge-review" aria-labelledby="review-title">
      <div className="row"><h2 id="review-title">Answer review</h2><button className="result-back" onClick={back}>Back</button></div>
      {questions.map((q, n) => (
        <article key={idOf(q)} className="battle-question">
          <small>{q.citations[0].lectureId}</small>
          <p>{n + 1}. <Cued stem={q.stem} cue={(q as { cue?: string }).cue} /></p>
          <div className="battle-choices">
            {q.choices.map((c, i) => <div key={i} className={i === q.correct ? "right key" : ""}>{i === q.correct && <span className="key-badge"><Check /> Answer key</span>}{c}</div>)}
          </div>
          {q.explanation && <p className="revenge-why"><b>Why:</b> {q.explanation}</p>}
        </article>
      ))}
    </section>
  );
}

// The words that unlock the answer, underlined with a glowing line so they come back to mind.
function Cued({ stem, cue }: { stem: string; cue?: string }) {
  const at = cue ? stem.indexOf(cue) : -1;
  if (!cue || at < 0) return <>{stem}</>;
  return <>{stem.slice(0, at)}<mark className="cue">{cue}</mark>{stem.slice(at + cue.length)}</>;
}

function Fragments({ questions, again, change }: { questions: LectureMCQ[]; again: () => void; change: () => void }) {
  const [deck] = useState(() => shuffled(questions)), [order] = useState(() => shuffled(shards.map((_, i) => i))),
    [run, setRun] = useState<Run>(begin), [index, setIndex] = useState(0), [picked, setPicked] = useState<number | null>(null),
    [crack, setCrack] = useState(0), [fresh, setFresh] = useState(0), [shown, show] = useState(false), [muted, mute] = useState(isMuted);
  const mirror = useRef<HTMLDivElement>(null);
  const q = deck[index % deck.length], placed = new Set(order.slice(0, run.placed));
  useEffect(() => (muted || run.result ? undefined : startAmbient()), [muted, !!run.result]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { ["./revenge/memory-1.webp", "./revenge/shatter.webp", "./revenge/heart-cracked.webp"].forEach((s) => { new Image().src = s; }); }, []);
  useEffect(() => {
    if (!run.result) return;
    if (run.result === "restored") { recordRestore(localStorage); logActivity(localStorage, ["restored"]); addCoins(localStorage, fresh * coinsPerFreshWin); }
    const id = setTimeout(() => show(true), run.result === "shattered" ? 2200 : 1200); // let the shatter or the glow play first
    return () => clearTimeout(id);
  }, [run.result]); // eslint-disable-line react-hooks/exhaustive-deps

  function choose(i: number) {
    if (run.result || picked !== null) return;
    const ok = i === q.correct, nextRun = answer(run, ok);
    recordAnswer(localStorage, ok, idOf(q));
    if (ok && solve(localStorage, idOf(q))) setFresh((f) => f + 1);
    if (!ok) {
      setCrack((c) => c + 1);
      if (!matchMedia("(prefers-reduced-motion:reduce)").matches) mirror.current?.animate([{ transform: "none" }, { transform: "translate(-1.2%,.5%)" }, { transform: "translate(1%,-.5%)" }, { transform: "translate(-.6%,.3%)" }, { transform: "none" }], 400);
    }
    play(nextRun.result === "shattered" ? "shatter" : nextRun.result === "restored" ? "restore" : ok ? "chime" : "crack");
    setPicked(i); setRun(nextRun);
    setTimeout(() => { setPicked(null); setIndex((n) => n + 1); }, 450);
  }

  const restored = run.result === "restored", shattered = run.result === "shattered";
  return (
    <section className="revenge" aria-label="Memory Fragments">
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
        <div className="revenge-bar">Shards {run.placed}/{shardCount}</div>
        <div className="revenge-hearts" aria-label={`${run.hearts} of ${hearts} hearts`}>
          {Array.from({ length: hearts }, (_, i) => <img key={i} alt="" src={i < run.hearts ? "./revenge/heart.webp" : "./revenge/heart-cracked.webp"} className={i < run.hearts ? "" : "lost"} />)}
        </div>
        <button className="revenge-bar revenge-sound" aria-label={muted ? "Turn sound on" : "Turn sound off"} onClick={() => { setMuted(!muted); mute(!muted); }}>{muted ? <VolumeX /> : <Volume2 />}</button>
        {shown && (
          <div className={`revenge-result ${restored ? "won" : "lost"}`} role="status">
            <h2>{restored ? "Memory restored" : "You lost"}</h2>
            <p>{restored ? "Every shard is back in place." : "The memory shattered. Your shards are gone."}</p>
            <dl className="result-stats">
              <div><dt>Shards</dt><dd>{run.placed}/{shardCount}</dd></div>
              <div><dt>Right</dt><dd>{run.right}</dd></div>
              <div><dt>Wrong</dt><dd>{run.wrong}</dd></div>
            </dl>
            {run.right > 0 && <p className="result-reward">{fresh ? <>+{fresh * xpPerQuestion} XP{restored && <> · <span className="gold">+{fresh * coinsPerFreshWin} coins</span></>}</> : "No XP: you solved these questions before"}</p>}
            <div className="result-actions">
              <button className="action" onClick={again}>{restored ? "Restore another" : "Try again"}</button>
              <button className="result-back" onClick={change}>Change lectures</button>
              <a className="result-back" href="#game-arena">Back to Game Arena</a>
            </div>
          </div>
        )}
      </div>
      {!run.result && (
        <div className="battle-question">
          <small>{q.citations[0].lectureId}</small>
          <p>{q.stem}</p>
          <div className="battle-choices">
            {q.choices.map((c, i) => (
              <button key={`${index}-${i}`} disabled={picked !== null} className={picked === i ? (i === q.correct ? "right" : "wrong") : ""} onClick={() => choose(i)}>{c}</button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
