import { LecturePicker } from "../rush/LecturePicker";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Heart, Lightbulb, Lock, Scissors, Shield, Volume2, VolumeX } from "lucide-react";
import { demo, subjects } from "../rush/questions";
import { logActivity, recordAnswer } from "../stats";
import { addCoins, coinsPerFreshWin, solve, xpPerQuestion } from "../wallet";
import { answer, hearts, hiddenChoices, items, maxQuestions, medal, monsterFor, monsters, nextMedal, readItems, recordDefeat, score, spendItem, startFight, applyItem, type Item, type Monster } from "./fight";
import { isMuted, play, setMuted, startTheme } from "./sfx";
import { minQuestions, recordWin } from "./achievements";
import { loadLook } from "../avatar/colors";
import { recolored } from "../avatar/recolor";
import { Portrait } from "../avatar/Portrait";
import "./battle.css";
import { tr } from "../i18n";
import { href, INVENTORY_TAB } from "../navigation";
import { readCosmetics, useCosmetics, weaponInfo, type AnyWeapon } from "../shop/cosmetics";
import { arm, frame, rigs, shotArt } from "./weapons";
import { WeaponArt } from "./WeaponArt";

// Sprite strips from scripts/battle-art.py: frames side by side, aspect = one frame's width / height.
const art = {
  doctor: { aspect: 1, idle: 4, attack: 4, hurt: 2, win: 4 },
  staph: { aspect: 400 / 360, idle: 4, attack: 4, hit: 2, defeat: 4 },
  phage: { aspect: 341 / 360, idle: 4, attack: 4, hit: 2, defeat: 4 },
  wraith: { aspect: 287 / 360, idle: 4, attack: 4, hit: 2, defeat: 4 },
  knight: { aspect: 357 / 360, idle: 4, attack: 4, hit: 2, defeat: 4 },
} as const;
type Pose = { who: keyof typeof art; anim: string; loop: boolean };
function Sprite({ who, anim, loop, ms, className }: Pose & { ms: number; className: string }) {
  const n = (art[who] as Record<string, number>)[anim];
  return (
    <div
      className={`sprite ${className}`}
      style={{
        aspectRatio: art[who].aspect,
        backgroundImage: `url(${dressed[`${who}-${anim}`] ?? `./battle/${who}-${anim}.webp`})`,
        backgroundSize: `${n * 100}% 100%`,
        animation: `sprite-play ${ms}ms steps(${n}, jump-none) ${loop ? "infinite" : "forwards"}`,
      }}
    />
  );
}

const strips = (who: keyof typeof art) => Object.keys(art[who]).filter((k) => k !== "aspect").map((anim) => `${who}-${anim}`);
// The strips one fight needs: the doctor, the chosen monster, both shots and the background.
const sheets = (m: Monster, weapon: AnyWeapon) => [...strips("doctor"), ...strips(m.id as keyof typeof art), `shot-${weapon}`, `${m.id}-projectile`, m.background];
// Decode every strip before the fight so the first attack does not stall on a download.
// Doctor strips wear the player's skin tone and hair color from the Profile editor and hold the equipped weapon.
const dressed: Record<string, string> = {};
const preload = (names: string[], weapon: AnyWeapon) => {
  const look = loadLook(localStorage), woman = look.gender === "female";
  return Promise.all(names.map((n) => {
    // The female strips are stand-ins from her Desk Rush sheet (scripts/avatar-female.py) until her battle poses are drawn.
    if (n.startsWith("doctor-")) return recolored(woman ? `./battle/${n.replace("-", "-f-")}.webp` : `./battle/${n}.webp`, woman ? { ...look, style: "classic" } : look, [frame.w, frame.h])
      .then((u) => arm(u, n.slice(7) as "idle", woman ? "female" : "male", weapon)).then((u) => { dressed[n] = u; const i = new Image(); i.src = u; return i.decode().catch(() => {}); });
    const i = new Image(); i.src = `./battle/${n}.webp`; return i.decode().catch(() => {});
  }));
};
const sparks = Array.from({ length: 16 }, (_, i) => ({ left: (i * 37) % 100, delay: -((i * 1.7) % 9), size: 4 + ((i * 7) % 9), dur: 7 + ((i * 3) % 6) }));
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Setup = { questions: number; lectures: string[] };
const allLectures = Object.values(subjects).flat();
const itemIcons = { hint: Lightbulb, fifty: Scissors, shield: Shield, heart: Heart };

export default function Battle() {
  const [setup, choose] = useState<Setup | null>(null), [round, next] = useState(0);
  return setup
    ? <Fight key={round} setup={setup} again={() => next((r) => r + 1)} change={() => choose(null)} />
    : <SetupScreen start={(s) => { choose(s); next((r) => r + 1); }} />;
}

function SetupScreen({ start }: { start: (s: Setup) => void }) {
  const [questions, setQuestions] = useState(10), [picked, pick] = useState<string[]>(allLectures);
  const weapon = useCosmetics().weapon ?? "pen", { name: weaponName, rarity } = weaponInfo(weapon);
  const monster = monsterFor(questions), ok = monster.art && picked.length > 0;
  return (
    <section className="battle battle-setup" aria-labelledby="setup-title">
      <h2 id="setup-title">{tr("Choose your battle")}</h2>
      <label className="setup-count">
        <span>{tr("Questions")} <b>{questions}</b></span>
        <input type="range" min={1} max={maxQuestions} value={questions} onChange={(e) => setQuestions(+e.target.value)} />
        <input type="number" min={1} max={maxQuestions} value={questions} aria-label={tr("Number of questions")} onChange={(e) => setQuestions(Math.min(maxQuestions, Math.max(1, Math.round(+e.target.value) || 1)))} />
      </label>
      <div className="setup-monsters" role="list">
        {monsters.map((m, i) => (
          <div key={m.id} role="listitem" className={`setup-monster${m === monster ? " on" : ""}${m.art ? "" : " locked"}`}>
            {m.art ? <div className="setup-art" style={{ backgroundImage: `url(./battle/${m.id}-idle.webp)` }} /> : <div className="setup-art"><Lock /></div>}
            <b>{m.art ? m.name : "???"}</b>
            <small>{i ? monsters[i - 1].upTo + 1 : 1}–{m.upTo} questions · {m.rank}</small>
          </div>
        ))}
      </div>
      {!monster.art && <p className="setup-note">This monster's art is still coming. Pick {monsters[0].upTo} questions or fewer for now.</p>}
      <div className={`setup-weapon r-${rarity.toLowerCase()}`}>
        <WeaponArt id={weapon} shot={false} />
        <span><small>{tr("Your weapon")}</small><b>{weaponName}</b><em>{tr(rarity)}</em></span>
        <a href={href("Inventory")} onClick={() => sessionStorage.setItem(INVENTORY_TAB, "weapons")}>{tr("Change weapon")}</a>
      </div>
      <LecturePicker picked={picked} pick={pick} />
      <p className="setup-note">Answer {questions} {questions === 1 ? "question" : "questions"} right before you lose {hearts} hearts. Files from your library come later.</p>
      <button className="action" disabled={!ok} onClick={() => start({ questions, lectures: picked })}>Fight {monster.art ? monster.name : ""}</button>
    </section>
  );
}

function Fight({ setup, again, change }: { setup: Setup; again: () => void; change: () => void }) {
  const monster: Monster = monsterFor(setup.questions);
  const [weapon] = useState<AnyWeapon>(() => readCosmetics(localStorage).weapon ?? "pen"), rig = rigs[weapon];
  const [deck] = useState(() => demo.deck(setup.lectures, setup.questions + hearts - 1)),
    [fight, setFight] = useState(() => startFight(setup.questions)),
    [owned, setOwned] = useState(() => readItems(localStorage)),
    [removed, setRemoved] = useState(0),
    [usedItems, setUsedItems] = useState(false),
    [fresh, setFresh] = useState(0), // questions solved for the first time in this fight
    [source, setSource] = useState(false),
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
    preload(sheets(monster, weapon), weapon).then(() => live.current && setReady(true));
    return () => { live.current = false; };
  }, [monster, weapon]);
  useEffect(() => (muted || fight.result || !ready ? undefined : startTheme(monster.theme)), [muted, !!fight.result, ready, monster]); // eslint-disable-line react-hooks/exhaustive-deps
  const q = deck[fight.answered % deck.length];

  async function choose(i: number) {
    if (busy || fight.result || !ready) return;
    const ok = i === q.correct, next = answer(fight, ok);
    recordAnswer(localStorage, ok, `${q.citations[0].lectureId}:${q.citations[0].passageId}`);
    const gained = ok ? solve(localStorage, `${q.citations[0].lectureId}:${q.citations[0].passageId}`) : 0, freshNow = fresh + (gained ? 1 : 0);
    if (gained) setFresh(freshNow);
    setBusy(true); setPicked(i); setSeq((s) => s + 1);
    if (ok) {
      setDoctor("attack"); await wait(260); // the third attack frame aims at the monster
      setShot("bolt"); play(rig.sound); await wait(330);
      setShot(null); setFoe("hit"); setFx("hit"); play("hit"); await wait(380);
    } else {
      setFoe("attack"); await wait(220);
      setShot("blob"); play("throw"); await wait(330);
      setShot(null); setDoctor("hurt"); setFx("hurt"); play("hurt"); await wait(380);
    }
    if (!live.current) return;
    setFx(""); setFight(next); setPicked(null); setRemoved(0); setSource(false); setSeq((s) => s + 1);
    if (next.result) play(next.result === "won" ? "win" : "lose");
    if (next.result === "won") { setFoe("defeat"); setDoctor("win"); setWins(recordDefeat(localStorage, monster.id)); addCoins(localStorage, freshNow * coinsPerFreshWin); if (setup.questions >= minQuestions) logActivity(localStorage, ["wins"]); recordWin(localStorage, { monster: monster.id, questions: setup.questions, damage: next.damage, usedItems }); }
    else { setFoe("idle"); setDoctor(next.result === "lost" ? "hurt" : "idle"); }
    setBusy(false);
  }
  function use(id: Item) {
    if (busy || fight.result || !spendItem(localStorage, id)) return;
    setOwned(readItems(localStorage)); setUsedItems(true);
    setFight((f) => applyItem(f, id));
    if (id === "hint") { setRemoved((r) => Math.max(r, 1)); setSource(true); }
    if (id === "fifty") setRemoved(2);
  }
  const hidden = hiddenChoices(q.correct, removed), cite = q.citations[0];

  return (
    <section className="battle" aria-label={`Battle with ${monster.name}`}>
      <div className={`battle-stage ${fx}`} style={{ "--hit": rig.glow } as CSSProperties}>
        <div className="battle-bg" style={{ backgroundImage: `url(./battle/${monster.background}.webp)` }} />
        <div className="battle-sparks" aria-hidden="true">
          {sparks.map((p, i) => <i key={i} style={{ left: `${p.left}%`, width: p.size, height: p.size, animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s` }} />)}
        </div>
        {!ready && <div className="battle-result" role="status"><p>{tr("Loading the battle…")}</p></div>}
        <div className="battle-bar foe-bar">
          <b>{monster.name}</b> <small>{monster.rank}</small>
          <span className="hp" role="meter" aria-label={tr("Monster health")} aria-valuemin={0} aria-valuemax={fight.hp} aria-valuenow={fight.monsterHp}>
            <i style={{ width: `${(100 * Math.max(0, fight.monsterHp)) / fight.hp}%` }} />
          </span>
        </div>
        <button className="battle-bar battle-sound" aria-pressed={!muted} aria-label={muted ? "Turn sound on" : "Turn sound off"} onClick={() => { setMuted(!muted); mute(!muted); }}>
          {muted ? <VolumeX /> : <Volume2 />}
        </button>
        <div className={`battle-bar you-bar${fight.shield ? " shielded" : ""}`} aria-label={`${fight.hearts} of ${fight.maxHearts} hearts left${fight.shield ? ", shield on" : ""}`}>
          {fight.maxHearts <= 6
            ? Array.from({ length: fight.maxHearts }, (_, i) => <span key={i} className={i < fight.hearts ? "heart" : "heart lost"}>♥</span>)
            : <><span className="heart">♥</span><b>{fight.hearts}/{fight.maxHearts}</b></>}
          {fight.shield && <Shield className="shield-on" />}
        </div>
        <div className="battle-bar progress-bar">Hits {fight.correct}/{setup.questions}</div>
        <Sprite key={`f${seq}${foe}`} who={monster.id as keyof typeof art} anim={foe} loop={foe === "idle"} ms={foe === "idle" ? 800 : 380} className="battle-foe" />
        {ready && <Sprite key={`d${seq}${doctor}`} who="doctor" anim={doctor} loop={doctor === "idle"} ms={doctor === "idle" ? 800 : doctor === "attack" ? 480 : 320} className="battle-doctor" />}
        {fx && <div className={`battle-flash ${fx}`} aria-hidden="true" />}
        {shot && <div className={`battle-shot ${shot}`} style={{ backgroundImage: `url(${shot === "bolt" ? shotArt(weapon) : `./battle/${monster.id}-projectile.webp`})` }} />}
        {fight.result && (() => {
          const sc = score(fight), won = fight.result === "won", got = medal(wins), next = nextMedal(wins);
          return (
            <div className={`battle-result ${won ? "victory" : "defeat"}`} role="status">
              {won && <div className="confetti" aria-hidden="true">{sparks.map((p, i) => <i key={i} style={{ left: `${p.left}%`, animationDelay: `${(i % 8) * 0.08}s` }} />)}</div>}
              <Portrait />
              <small className="result-kicker">{won ? "Victory" : "Defeat"}</small>
              <h2>{won ? `${monster.name} defeated!` : tr("You fainted…")}</h2>
              <div className="stars" aria-label={`${sc.stars} of 3 stars`}>
                {[1, 2, 3].map((n) => <span key={n} className={n <= sc.stars ? "on" : ""} style={{ animationDelay: `${0.25 + n * 0.18}s` }}>★</span>)}
              </div>
              <dl className="result-stats">
                <div><dt>{tr("Correct")}</dt><dd>{sc.correct}/{sc.answered}</dd></div>
                <div><dt>{tr("Accuracy")}</dt><dd>{Math.round(sc.accuracy * 100)}%</dd></div>
                <div><dt>{tr("Hearts left")}</dt><dd>{Math.max(0, fight.hearts)}/{fight.maxHearts}</dd></div>
              </dl>
              <p className="result-reward">
                {fresh ? <>+{fresh * xpPerQuestion} XP{won && <> · <span className="gold">+{fresh * coinsPerFreshWin} coins</span></>}</> : "No XP: you solved all these questions before"}
              </p>
              {won && (
                <div className="result-medal">
                  <span><b className={got?.toLowerCase()}>{got ? `${got} medal` : "No medal yet"}</b> · {wins} {wins === 1 ? "win" : "wins"}</span>
                  {next && <span className="beast-next"><i style={{ width: `${(100 * wins) / next[1]}%` }} /></span>}
                  <small>{next ? `${next[1] - wins} more for ${next[0]}` : tr("All medals earned")}</small>
                </div>
              )}
              <div className="result-actions">
                <button className="action" onClick={again}>{won ? "Fight again" : "Try again"}</button>
                <button className="result-back" onClick={change}>{tr("Change battle")}</button>
                <a className="result-back" href="#game-arena">{tr("Back to Game Arena")}</a>
              </div>
            </div>
          );
        })()}
      </div>
      {!fight.result && (
        <div className="battle-question">
          <p>{q.stem}</p>
          <div className="battle-choices">
            {q.choices.map((c, i) => hidden.includes(i) ? <button key={i} className="gone" disabled aria-label={tr("Removed answer")} /> : (
              <button key={i} disabled={busy || !ready} className={picked === i ? (i === q.correct ? "right" : "wrong") : ""} onClick={() => choose(i)}>
                {c}
              </button>
            ))}
          </div>
          {source && <p className="battle-hint">Hint: see {cite.lectureId}, page {cite.page}.</p>}
          <div className="battle-items" aria-label={tr("Helpers")}>
            {items.map((it) => {
              const Icon = itemIcons[it.id], n = owned[it.id];
              return (
                <button key={it.id} disabled={!n || busy || !ready} title={n ? it.about : `${it.about}. Buy it in the Shop.`} onClick={() => use(it.id)}>
                  <Icon /> <span>{it.name}</span> <b>{n}</b>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
