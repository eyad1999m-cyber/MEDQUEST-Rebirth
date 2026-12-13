import { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { demo, subjects } from "../rush/questions";
import { recordAnswer } from "../stats";
import { answer, hearts as maxHearts, medal, monsters, nextMedal, recordDefeat, score, startFight, type Monster } from "./fight";
import { isMuted, play, setMuted } from "./sfx";
import "./battle.css";

// Sprite strips from scripts/battle-art.py: frames side by side, aspect = one frame's width / height.
const art = {
  doctor: { aspect: 343 / 420, idle: 4, attack: 4, hurt: 2, win: 4 },
  staph: { aspect: 400 / 360, idle: 4, attack: 4, hit: 2, defeat: 4 },
} as const;
type Pose = { who: "doctor" | "staph"; anim: string; loop: boolean };
function Sprite({ who, anim, loop, ms, className }: Pose & { ms: number; className: string }) {
  const n = (art[who] as Record<string, number>)[anim];
  return (
    <div
      className={`sprite ${className}`}
      style={{
        aspectRatio: art[who].aspect,
        backgroundImage: `url(./battle/${who}-${anim}.webp)`,
        backgroundSize: `${n * 100}% 100%`,
        animation: `sprite-play ${ms}ms steps(${n}, jump-none) ${loop ? "infinite" : "forwards"}`,
      }}
    />
  );
}

const lectures = Object.values(subjects).flat();
const sheets = [
  ...Object.entries(art).flatMap(([who, a]) => Object.keys(a).filter((k) => k !== "aspect").map((anim) => `${who}-${anim}`)),
  "pen-bolt", "staph-projectile",
];
// Decode every strip before the fight so the first attack does not stall on a download.
const preload = (names: string[]) => Promise.all(names.map((n) => { const i = new Image(); i.src = `./battle/${n}.webp`; return i.decode().catch(() => {}); }));
const sparks = Array.from({ length: 16 }, (_, i) => ({ left: (i * 37) % 100, delay: -((i * 1.7) % 9), size: 4 + ((i * 7) % 9), dur: 7 + ((i * 3) % 6) }));
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function Battle() {
  const monster: Monster = monsters[0];
  const [deck, setDeck] = useState(() => demo.deck(lectures, 20, false)),
    [fight, setFight] = useState(() => startFight(monster)),
    [doctor, setDoctor] = useState("idle"),
    [foe, setFoe] = useState("idle"),
    [shot, setShot] = useState<"bolt" | "blob" | null>(null),
    [busy, setBusy] = useState(false),
    [picked, setPicked] = useState<number | null>(null),
    [wins, setWins] = useState(0),
    [ready, setReady] = useState(false),
    [fx, setFx] = useState(""),
    [muted, mute] = useState(isMuted),
    [seq, setSeq] = useState(0); // restarts one-shot animations
  const live = useRef(true);
  useEffect(() => {
    preload([...sheets, monster.background]).then(() => live.current && setReady(true));
    return () => { live.current = false; };
  }, [monster.background]);
  const q = deck[fight.answered % deck.length];

  async function choose(i: number) {
    if (busy || fight.result || !ready) return;
    const ok = i === q.correct, next = answer(fight, ok);
    recordAnswer(localStorage, ok);
    setBusy(true); setPicked(i); setSeq((s) => s + 1);
    if (ok) {
      setDoctor("attack"); await wait(220);
      setShot("bolt"); play("zap"); await wait(330);
      setShot(null); setFoe("hit"); setFx("hit"); play("hit"); await wait(380);
    } else {
      setFoe("attack"); await wait(220);
      setShot("blob"); play("throw"); await wait(330);
      setShot(null); setDoctor("hurt"); setFx("hurt"); play("hurt"); await wait(380);
    }
    if (!live.current) return;
    setFx(""); setFight(next); setPicked(null); setSeq((s) => s + 1);
    if (next.result) play(next.result === "won" ? "win" : "lose");
    if (next.result === "won") { setFoe("defeat"); setDoctor("win"); setWins(recordDefeat(localStorage, monster.id)); }
    else { setFoe("idle"); setDoctor(next.result === "lost" ? "hurt" : "idle"); }
    setBusy(false);
  }
  function again() {
    setDeck(demo.deck(lectures, 20, false)); setFight(startFight(monster));
    setDoctor("idle"); setFoe("idle"); setSeq((s) => s + 1);
  }

  return (
    <section className="battle" aria-label={`Battle with ${monster.name}`}>
      <div className={`battle-stage ${fx}`}>
        <div className="battle-bg" style={{ backgroundImage: `url(./battle/${monster.background}.webp)` }} />
        <div className="battle-sparks" aria-hidden="true">
          {sparks.map((p, i) => <i key={i} style={{ left: `${p.left}%`, width: p.size, height: p.size, animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s` }} />)}
        </div>
        {!ready && <div className="battle-result" role="status"><p>Loading the battle…</p></div>}
        <div className="battle-bar foe-bar">
          <b>{monster.name}</b> <small>{monster.rank}</small>
          <span className="hp" role="meter" aria-label="Monster health" aria-valuemin={0} aria-valuemax={monster.hp} aria-valuenow={fight.monsterHp}>
            <i style={{ width: `${(100 * Math.max(0, fight.monsterHp)) / monster.hp}%` }} />
          </span>
        </div>
        <button className="battle-bar battle-sound" aria-pressed={!muted} aria-label={muted ? "Turn sound on" : "Turn sound off"} onClick={() => { setMuted(!muted); mute(!muted); }}>
          {muted ? <VolumeX /> : <Volume2 />}
        </button>
        <div className="battle-bar you-bar" aria-label={`${fight.hearts} of ${maxHearts} hearts left`}>
          {Array.from({ length: maxHearts }, (_, i) => <span key={i} className={i < fight.hearts ? "heart" : "heart lost"}>♥</span>)}
        </div>
        <Sprite key={`f${seq}${foe}`} who="staph" anim={foe} loop={foe === "idle"} ms={foe === "idle" ? 800 : 380} className="battle-foe" />
        <Sprite key={`d${seq}${doctor}`} who="doctor" anim={doctor} loop={doctor === "idle"} ms={doctor === "idle" ? 800 : 320} className="battle-doctor" />
        {fx && <div className={`battle-flash ${fx}`} aria-hidden="true" />}
        {shot && <div className={`battle-shot ${shot}`} style={{ backgroundImage: `url(./battle/${shot === "bolt" ? "pen-bolt" : "staph-projectile"}.webp)` }} />}
        {fight.result && (() => {
          const sc = score(fight, monster), won = fight.result === "won", got = medal(wins), next = nextMedal(wins);
          return (
            <div className={`battle-result ${won ? "victory" : "defeat"}`} role="status">
              {won && <div className="confetti" aria-hidden="true">{sparks.map((p, i) => <i key={i} style={{ left: `${p.left}%`, animationDelay: `${(i % 8) * 0.08}s` }} />)}</div>}
              <small className="result-kicker">{won ? "Victory" : "Defeat"}</small>
              <h2>{won ? `${monster.name} defeated!` : "You fainted…"}</h2>
              <div className="stars" aria-label={`${sc.stars} of 3 stars`}>
                {[1, 2, 3].map((n) => <span key={n} className={n <= sc.stars ? "on" : ""} style={{ animationDelay: `${0.25 + n * 0.18}s` }}>★</span>)}
              </div>
              <dl className="result-stats">
                <div><dt>Correct</dt><dd>{sc.correct}/{sc.answered}</dd></div>
                <div><dt>Accuracy</dt><dd>{Math.round(sc.accuracy * 100)}%</dd></div>
                <div><dt>Hearts left</dt><dd>{Math.max(0, fight.hearts)}/{maxHearts}</dd></div>
              </dl>
              {won && (
                <div className="result-medal">
                  <span><b className={got?.toLowerCase()}>{got ? `${got} medal` : "No medal yet"}</b> · {wins} {wins === 1 ? "win" : "wins"}</span>
                  {next && <span className="beast-next"><i style={{ width: `${(100 * wins) / next[1]}%` }} /></span>}
                  <small>{next ? `${next[1] - wins} more for ${next[0]}` : "All medals earned"}</small>
                </div>
              )}
              <div className="result-actions">
                <button className="action" onClick={again}>{won ? "Fight again" : "Try again"}</button>
                <a className="result-back" href="#game-arena">Back to Game Arena</a>
              </div>
            </div>
          );
        })()}
      </div>
      {!fight.result && (
        <div className="battle-question">
          <p>{q.stem}</p>
          <div className="battle-choices">
            {q.choices.map((c, i) => (
              <button key={i} disabled={busy || !ready} className={picked === i ? (i === q.correct ? "right" : "wrong") : ""} onClick={() => choose(i)}>
                {c}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
