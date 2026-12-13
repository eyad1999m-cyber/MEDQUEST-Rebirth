import { useEffect, useRef, useState } from "react";
import { demo, subjects } from "../rush/questions";
import { recordAnswer } from "../stats";
import { answer, hearts as maxHearts, medal, monsters, recordDefeat, startFight, type Monster } from "./fight";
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
    [seq, setSeq] = useState(0); // restarts one-shot animations
  const live = useRef(true);
  useEffect(() => () => { live.current = false; }, []);
  const q = deck[fight.answered % deck.length];

  async function choose(i: number) {
    if (busy || fight.result) return;
    const ok = i === q.correct, next = answer(fight, ok);
    recordAnswer(localStorage, ok);
    setBusy(true); setPicked(i); setSeq((s) => s + 1);
    if (ok) {
      setDoctor("attack"); await wait(350);
      setShot("bolt"); await wait(450);
      setShot(null); setFoe("hit"); await wait(450);
    } else {
      setFoe("attack"); await wait(350);
      setShot("blob"); await wait(450);
      setShot(null); setDoctor("hurt"); await wait(450);
    }
    if (!live.current) return;
    setFight(next); setPicked(null); setSeq((s) => s + 1);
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
      <div className="battle-stage" style={{ backgroundImage: `url(./battle/${monster.background}.webp)` }}>
        <div className="battle-bar foe-bar">
          <b>{monster.name}</b> <small>{monster.rank}</small>
          <span className="hp" role="meter" aria-label="Monster health" aria-valuemin={0} aria-valuemax={monster.hp} aria-valuenow={fight.monsterHp}>
            <i style={{ width: `${(100 * Math.max(0, fight.monsterHp)) / monster.hp}%` }} />
          </span>
        </div>
        <div className="battle-bar you-bar" aria-label={`${fight.hearts} of ${maxHearts} hearts left`}>
          {Array.from({ length: maxHearts }, (_, i) => <span key={i} className={i < fight.hearts ? "heart" : "heart lost"}>♥</span>)}
        </div>
        <Sprite key={`f${seq}${foe}`} who="staph" anim={foe} loop={foe === "idle"} ms={foe === "idle" ? 900 : 450} className="battle-foe" />
        <Sprite key={`d${seq}${doctor}`} who="doctor" anim={doctor} loop={doctor === "idle"} ms={doctor === "idle" ? 900 : 400} className="battle-doctor" />
        {shot && <div className={`battle-shot ${shot}`} style={{ backgroundImage: `url(./battle/${shot === "bolt" ? "pen-bolt" : "staph-projectile"}.webp)` }} />}
        {fight.result && (
          <div className="battle-result" role="status">
            <h2>{fight.result === "won" ? `${monster.name} defeated!` : "You fainted…"}</h2>
            {fight.result === "won" && <p>Wins: {wins}{medal(wins) ? ` · ${medal(wins)} medal` : ""} · see your Bestiary on Profile</p>}
            <button className="action" onClick={again}>{fight.result === "won" ? "Fight again" : "Try again"}</button>
          </div>
        )}
      </div>
      {!fight.result && (
        <div className="battle-question">
          <p>{q.stem}</p>
          <div className="battle-choices">
            {q.choices.map((c, i) => (
              <button key={i} disabled={busy} className={picked === i ? (i === q.correct ? "right" : "wrong") : ""} onClick={() => choose(i)}>
                {c}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
