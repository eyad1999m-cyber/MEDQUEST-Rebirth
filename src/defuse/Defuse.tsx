import { allLectures, LecturePicker, NoQuestions, useHasQuestions } from "../rush/LecturePicker";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowLeft, Bomb as BombIcon, Volume2, VolumeX } from "lucide-react";
import { provider } from "../rush/questions";
import { logActivity, recordAnswer } from "../stats";
import { bump } from "../achievements/engine";
import { solve } from "../wallet";
import { popReward } from "../rewardPop";
import { isMuted, play, setMuted, startTension } from "../battle/sfx";
import { answer, arm, clock, goalFor, modes, penaltySeconds, questionSeconds, tick, type Bomb } from "./bomb";
import { Portrait } from "../avatar/Portrait";
import MarkStrip from "../qbook/MarkStrip";
import "../battle/battle.css";
import "./defuse.css";
import { tr } from "../i18n";
import { trf } from "../hospital/words";

type Setup = { minutes: number; lectures: string[] };
// Debris and smoke for the explosion: fixed pseudo-random spreads so each render is identical.
const debris = Array.from({ length: 28 }, (_, i) => ({ a: (i * 137.5) % 360, d: 28 + ((i * 53) % 40), s: 4 + ((i * 7) % 9), r: (i * 97) % 720 - 360, t: 0.7 + ((i * 13) % 6) / 10 }));
const smoke = Array.from({ length: 9 }, (_, i) => ({ a: i * 40, d: 10 + ((i * 17) % 14), s: 22 + ((i * 11) % 16), t: 1.6 + (i % 3) * 0.3 }));
const embers = Array.from({ length: 18 }, (_, i) => ({ x: (i * 41) % 100, delay: 0.6 + ((i * 7) % 10) / 10, t: 2 + (i % 4) * 0.5 }));
const shuffled = <T,>(a: T[]) => a.map((x) => [Math.random(), x] as const).sort((p, q) => p[0] - q[0]).map(([, x]) => x);

export default function Defuse() {
  const [setup, choose] = useState<Setup | null>(null), [round, next] = useState(0), has = useHasQuestions();
  if (!has) return <><a className="battle-leave" href="#game-arena"><ArrowLeft /> {tr("Back")}</a><NoQuestions /></>;
  return setup
    ? <Round key={round} setup={setup} again={() => next((r) => r + 1)} change={() => choose(null)} />
    : <SetupScreen start={(s) => { choose(s); next((r) => r + 1); }} />;
}

function SetupScreen({ start }: { start: (s: Setup) => void }) {
  const [minutes, setMinutes] = useState<number>(2), [picked, pick] = useState<string[]>(allLectures);
  return (
    <section className="defuse defuse-setup" aria-labelledby="defuse-title">
      <a className="battle-leave" href="#game-arena"><ArrowLeft /> {tr("Back")}</a>
      <h2 id="defuse-title">{tr("Arm the bomb")}</h2>
      <div className="defuse-modes" role="radiogroup" aria-label={tr("Bomb timer")}>
        {modes.map((m) => (
          <button key={m} role="radio" aria-checked={minutes === m} className={minutes === m ? "on" : ""} onClick={() => setMinutes(m)}>
            <b>{clock(m * 60000)}</b><small>{trf("{n} right answers to defuse", { n: goalFor(m) })}</small>
          </button>
        ))}
      </div>
      <LecturePicker picked={picked} pick={pick} />
      <p className="setup-note">{trf("Every question has a {q} s fuse: run out and it blows. A wrong answer burns {p} s off the bomb. Questions come in random order.", { q: questionSeconds, p: penaltySeconds })}</p>
      <button className="action" disabled={!picked.length} onClick={() => start({ minutes, lectures: picked })}><BombIcon /> {tr("Start the timer")}</button>
    </section>
  );
}

function Round({ setup, again, change }: { setup: Setup; again: () => void; change: () => void }) {
  const [deck] = useState(() => shuffled(provider.deck(setup.lectures, goalFor(setup.minutes) * 4))),
    [bomb, setBomb] = useState<Bomb>(() => arm(setup.minutes, Date.now())),
    [now, setNow] = useState(Date.now),
    [index, setIndex] = useState(0),
    [picked, setPicked] = useState<number | null>(null),
    [paid, setPaid] = useState({ xp: 0, coins: 0 }),
    [muted, mute] = useState(isMuted);
  const bombRef = useRef(bomb); bombRef.current = bomb;
  const lastSecond = useRef(-1);
  useEffect(() => (muted || bomb.result ? undefined : startTension()), [muted, !!bomb.result]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { new Image().src = "./defuse/boom.webp"; }, []); // ready before the bomb blows
  useEffect(() => {
    const id = setInterval(() => {
      const t = Date.now(), b = tick(bombRef.current, t);
      setNow(t);
      if (b !== bombRef.current) { setBomb(b); play("boom"); return; }
      const s = Math.ceil((Math.min(b.fuseAt, b.endsAt) - t) / 1000);
      if (s !== lastSecond.current && s <= 10) play("beep");
      lastSecond.current = s;
    }, 200);
    return () => clearInterval(id);
  }, []);
  useEffect(() => { if (bomb.result === "defused") { logActivity(localStorage, ["defused"]); bump(localStorage, "bomb.defused"); if (bomb.wrong === 0) bump(localStorage, "bomb.clean"); } }, [bomb.result]); // eslint-disable-line react-hooks/exhaustive-deps
  const at = bomb.stoppedAt ?? now, q = deck[index % deck.length], fuseLeft = Math.max(0, bomb.fuseAt - at), bombLeft = bomb.endsAt - at;

  function choose(i: number, button: Element) {
    if (bomb.result || picked !== null) return;
    const ok = i === q.correct, t = Date.now(), next = answer(bomb, ok, t);
    recordAnswer(localStorage, ok, `${q.citations[0].lectureId}:${q.citations[0].passageId}`);
    const won = ok && solve(localStorage, `${q.citations[0].lectureId}:${q.citations[0].passageId}`);
    if (won) { setPaid((p) => ({ xp: p.xp + won.xp, coins: p.coins + won.coins })); popReward(won, button.getBoundingClientRect()); }
    setPicked(i);
    play(next.result === "boom" ? "boom" : next.result === "defused" ? "defused" : ok ? "snip" : "alarm");
    setTimeout(() => { setPicked(null); setIndex((n) => n + 1); }, 350);
    setBomb(next); setNow(t);
  }

  function leave() {
    if (!(bomb.right + bomb.wrong) || confirm(tr("Leave this round? Your progress in it is lost."))) change();
  }

  const boom = bomb.result === "boom", defused = bomb.result === "defused";
  return (
    <section className="defuse" aria-label={tr("Bomb Defusal")}>
      {!bomb.result && <button className="battle-leave" onClick={leave}><ArrowLeft /> {tr("Back")}</button>}
      <div className={`defuse-stage${boom ? " exploded" : ""}${!bomb.result && fuseLeft < 10000 ? " urgent" : ""}`} style={{ backgroundImage: "url(./defuse/bomb.webp)" }}>
        {boom && (
          <div className="blast" aria-hidden="true">
            <div className="blast-scene" style={{ backgroundImage: "url(./defuse/boom.webp)" }} />
            <div className="blast-fireball" />
            <div className="blast-ring" />
            <div className="blast-ring late" />
            {smoke.map((p, i) => <i key={`s${i}`} className="smoke" style={{ "--a": `${p.a}deg`, "--d": `${p.d}cqw`, "--s": `${p.s}cqw`, animationDuration: `${p.t}s` } as CSSProperties} />)}
            {debris.map((p, i) => <i key={`d${i}`} className="debris" style={{ "--a": `${p.a}deg`, "--d": `${p.d}cqw`, "--r": `${p.r}deg`, width: p.s, height: p.s * 0.7, animationDuration: `${p.t}s` } as CSSProperties} />)}
            {embers.map((p, i) => <i key={`e${i}`} className="ember" style={{ left: `${p.x}%`, animationDelay: `${p.delay}s`, animationDuration: `${p.t}s` }} />)}
            <div className="blast-flash" />
          </div>
        )}
        {!bomb.result && <div className="lcd" role="timer" aria-label={tr("Bomb timer")}>{clock(bombLeft)}</div>}
        <div className="defuse-bar">{tr("Defused wires")} <bdi>{bomb.right}/{bomb.goal}</bdi></div>
        <button className="defuse-bar defuse-sound" aria-label={tr(muted ? "Turn sound on" : "Turn sound off")} onClick={() => { setMuted(!muted); mute(!muted); }}>{muted ? <VolumeX /> : <Volume2 />}</button>
        {bomb.result && (
          <div className={`defuse-result ${defused ? "won" : "lost"}`} role="status">
            <Portrait />
            {defused ? <h2>{tr("Bomb defused!")}</h2> : <h2 className="sr-only">{tr(bomb.cause === "fuse" ? "The question fuse ran out" : "The bomb timer ran out")}</h2>}
            {boom && <p>{bomb.cause === "fuse" ? trf("You took longer than {q} s on one question.", { q: questionSeconds }) : tr("The bomb timer hit zero.")}</p>}
            <dl className="result-stats">
              <div><dt>{tr("Right")}</dt><dd>{bomb.right}/{bomb.goal}</dd></div>
              <div><dt>{tr("Wrong")}</dt><dd>{bomb.wrong}</dd></div>
              <div><dt>{tr("Time left")}</dt><dd>{defused ? clock(bombLeft) : "00:00"}</dd></div>
            </dl>
            {bomb.right > 0 && <p className="result-reward">{paid.xp ? <>+{paid.xp} XP · <span className="gold">{trf("+{n} coins", { n: paid.coins })}</span></> : tr("No XP: you solved all these questions before")}</p>}
            <div className="result-actions">
              <button className="action" onClick={again}>{tr(defused ? "Play again" : "Try again")}</button>
              <button className="result-back" onClick={change}>{tr("Change timer")}</button>
              <a className="result-back" href="#game-arena">{tr("Back to Game Arena")}</a>
            </div>
          </div>
        )}
      </div>
      {!bomb.result && (
        <div className={"battle-question" + (q.mark ? " marked " + q.mark.level : "")}>
          <MarkStrip mark={q.mark} />
          <div className="fuse" role="meter" aria-label={tr("Question fuse")} aria-valuemin={0} aria-valuemax={questionSeconds} aria-valuenow={Math.ceil(fuseLeft / 1000)}>
            <i style={{ width: `${(100 * fuseLeft) / (questionSeconds * 1000)}%` }} /><span>{trf("{n} s", { n: Math.ceil(fuseLeft / 1000) })}</span>
          </div>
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
