import { allLectures, LecturePicker, NoQuestions, useHasQuestions } from "../rush/LecturePicker";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowLeft, Check, Lock, Shield, Volume2, VolumeX, X } from "lucide-react";
import { provider } from "../rush/questions";
import { logActivity, recordAnswer } from "../stats";
import { solve } from "../wallet";
import { popReward } from "../rewardPop";
import { answer, hearts, hiddenChoices, items, maxQuestions, medal, monsterFor, monsters, nextMedal, readItems, recordDefeat, score, spendItem, startFight, applyItem, type Item, type Monster } from "./fight";
import { isMuted, play, setMuted, startTheme } from "./sfx";
import { minQuestions, recordWin } from "./achievements";
import { loadLook } from "../avatar/colors";
import { recolored } from "../avatar/recolor";
import { withHair } from "../avatar/girlHair";
import { Portrait } from "../avatar/Portrait";
import MarkStrip from "../qbook/MarkStrip";
import "./battle.css";
import { tr } from "../i18n";
import { trf } from "../hospital/words";
import { href, INVENTORY_TAB } from "../navigation";
import { readCosmetics, useCosmetics, weaponInfo, type AnyWeapon } from "../shop/cosmetics";
import { arm, bodyOf, rigs, shotArt } from "./weapons";
import { WeaponArt } from "./WeaponArt";

// Sprite strips from scripts/battle-art.py: frames side by side, aspect = one frame's width / height.
const art = {
  doctor: { aspect: 1, idle: 4, attack: 4, hurt: 2, win: 4 },
  staph: { aspect: 400 / 360, idle: 4, attack: 4, hit: 2, defeat: 4 },
  phage: { aspect: 341 / 360, idle: 4, attack: 4, hit: 2, defeat: 4 },
  wraith: { aspect: 287 / 360, idle: 4, attack: 4, hit: 2, defeat: 4 },
  knight: { aspect: 357 / 360, idle: 4, attack: 4, hit: 2, defeat: 4 },
  cyst: { aspect: 376 / 360, idle: 4, attack: 4, hit: 2, defeat: 4 },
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
  const look = loadLook(localStorage), body = bodyOf(look), woman = look.gender === "female";
  return Promise.all(names.map((n) => {
    if (n.startsWith("doctor-")) return withHair(`./battle/${body}${n.slice(6)}.webp`, `${body.slice(9)}${n.slice(6)}`, look, 430, 420).then((u) => recolored(u, woman ? { ...look, style: "classic" } : look, [343, 420]))
      .then((u) => arm(u, n.slice(7) as "idle", body, weapon)).then((u) => { dressed[n] = u; const i = new Image(); i.src = u; return i.decode().catch(() => {}); });
    const i = new Image(); i.src = `./battle/${n}.webp`; return i.decode().catch(() => {});
  }));
};
const sparks = Array.from({ length: 16 }, (_, i) => ({ left: (i * 37) % 100, delay: -((i * 1.7) % 9), size: 4 + ((i * 7) % 9), dur: 7 + ((i * 3) % 6) }));
// What the monster says when the answer is wrong.
const roasts = [
  "Even I knew that one, and I'm a germ.",
  "Did you study, or just highlight?",
  "Your patient just asked for another doctor.",
  "Bold answer. Wrong, but bold.",
  "Go back to the book, doctor.",
];
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Setup = { questions: number; lectures: string[] };

export default function Battle() {
  const [setup, choose] = useState<Setup | null>(null), [round, next] = useState(0), has = useHasQuestions();
  if (!has) return <><a className="battle-leave" href="#game-arena"><ArrowLeft /> {tr("Back")}</a><NoQuestions /></>;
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
          <div key={m.id} role="listitem" data-rank={m.rank} className={`setup-monster${m === monster ? " on" : ""}${m.art ? "" : " locked"}`}>
            {m.art ? <div className="setup-art" style={{ backgroundImage: `url(./battle/${m.id}-idle.webp)` }} /> : <div className="setup-art"><Lock /></div>}
            <b>{m.art ? m.name : "???"}</b>
            <em className="setup-rank">{tr(m.rank)}</em>
            <small>{trf("{a}–{b} questions", { a: i ? monsters[i - 1].upTo + 1 : 1, b: m.upTo })}</small>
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
      <p className="setup-note">{trf("Answer {n} questions right before you lose {h} hearts.", { n: questions, h: hearts })}</p>
      <button className="action" disabled={!ok} onClick={() => start({ questions, lectures: picked })}>{tr("Fight")} <bdi>{monster.art ? monster.name : ""}</bdi></button>
    </section>
  );
}

function Fight({ setup, again, change }: { setup: Setup; again: () => void; change: () => void }) {
  const monster: Monster = monsterFor(setup.questions);
  const [weapon] = useState<AnyWeapon>(() => readCosmetics(localStorage).weapon ?? "pen"), rig = rigs[weapon];
  const [deck] = useState(() => provider.deck(setup.lectures, setup.questions + hearts - 1)),
    [fight, setFight] = useState(() => startFight(setup.questions)),
    [owned, setOwned] = useState(() => readItems(localStorage)),
    [removed, setRemoved] = useState(0),
    [usedItems, setUsedItems] = useState(false),
    [paid, setPaid] = useState({ xp: 0, coins: 0 }), // questions solved for the first time in this fight
    [source, setSource] = useState(false),
    [doctor, setDoctor] = useState("idle"),
    [foe, setFoe] = useState("idle"),
    [shot, setShot] = useState<"bolt" | "blob" | null>(null),
    [busy, setBusy] = useState(false),
    [picked, setPicked] = useState<number | null>(null),
    [missed, setMissed] = useState<(() => void) | null>(null), // a wrong answer waits here, showing the right one, until Next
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

  async function choose(i: number, button: Element) {
    if (busy || fight.result || !ready) return;
    const ok = i === q.correct, next = answer(fight, ok);
    recordAnswer(localStorage, ok, `${q.citations[0].lectureId}:${q.citations[0].passageId}`);
    const won = ok && solve(localStorage, `${q.citations[0].lectureId}:${q.citations[0].passageId}`);
    if (won) { setPaid((p) => ({ xp: p.xp + won.xp, coins: p.coins + won.coins })); popReward(won, button.getBoundingClientRect()); }
    setBusy(true); setPicked(i); setSeq((s) => s + 1);
    if (ok) {
      setDoctor("attack"); await wait(260); // the third attack frame aims at the monster
      setShot("bolt"); play(rig.sound); await wait(330);
      setShot(null); setFoe("hit"); setFx("hit"); play("hit"); await wait(380);
    } else {
      setFoe("attack"); await wait(220);
      setShot("blob"); play("throw"); await wait(330);
      setShot(null); setDoctor("hurt"); setFx("hurt"); play("hurt"); await wait(380);
      if (!live.current) return;
      setFx(""); setFoe("idle"); setDoctor("idle");
      await new Promise<void>((done) => setMissed(() => done));
      setMissed(null);
    }
    if (!live.current) return;
    setFx(""); setFight(next); setPicked(null); setRemoved(0); setSource(false); setSeq((s) => s + 1);
    if (next.result) play(next.result === "won" ? "win" : "lose");
    if (next.result === "won") { setFoe("defeat"); setDoctor("win"); setWins(recordDefeat(localStorage, monster.id)); if (setup.questions >= minQuestions) logActivity(localStorage, ["wins"]); recordWin(localStorage, { monster: monster.id, questions: setup.questions, damage: next.damage, usedItems }); }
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

  const leave = () => { if (!fight.answered && !missed || confirm(tr("Leave this battle? Your progress in it is lost."))) change(); };
  return (
    <section className="battle" aria-label={trf("Battle with {name}", { name: monster.name })}>
      {!fight.result && <button className="battle-leave" onClick={leave}><ArrowLeft /> {tr("Back")}</button>}
      <div className={`battle-stage ${fx}`} style={{ "--hit": rig.glow } as CSSProperties}>
        <div className="battle-bg" style={{ backgroundImage: `url(./battle/${monster.background}.webp)` }} />
        <div className="battle-sparks" aria-hidden="true">
          {sparks.map((p, i) => <i key={i} style={{ left: `${p.left}%`, width: p.size, height: p.size, animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s` }} />)}
        </div>
        {!ready && <div className="battle-result" role="status"><p>{tr("Loading the battle…")}</p></div>}
        <div className="battle-bar foe-bar">
          <b>{monster.name}</b> <small>{tr(monster.rank)}</small>
          <span className="hp" role="meter" aria-label={tr("Monster health")} aria-valuemin={0} aria-valuemax={fight.hp} aria-valuenow={fight.monsterHp}>
            <i style={{ width: `${(100 * Math.max(0, fight.monsterHp)) / fight.hp}%` }} />
          </span>
        </div>
        <button className="battle-bar battle-sound" aria-pressed={!muted} aria-label={tr(muted ? "Turn sound on" : "Turn sound off")} onClick={() => { setMuted(!muted); mute(!muted); }}>
          {muted ? <VolumeX /> : <Volume2 />}
        </button>
        <div className={`battle-bar you-bar${fight.shield ? " shielded" : ""}`} aria-label={trf("{n} of {max} hearts left", { n: fight.hearts, max: fight.maxHearts }) + (fight.shield ? tr(", shield on") : "")}>
          {fight.maxHearts <= 6
            ? Array.from({ length: fight.maxHearts }, (_, i) => <span key={i} className={i < fight.hearts ? "heart" : "heart lost"}>♥</span>)
            : <><span className="heart">♥</span><b>{fight.hearts}/{fight.maxHearts}</b></>}
          {fight.shield && <Shield className="shield-on" />}
        </div>
        <div className="battle-bar progress-bar">{tr("Hits")} {fight.correct}/{setup.questions}</div>
        <Sprite key={`f${seq}${foe}`} who={monster.id as keyof typeof art} anim={foe} loop={foe === "idle"} ms={foe === "idle" ? 800 : 380} className={`battle-foe ${monster.id}`} />
        {ready && <Sprite key={`d${seq}${doctor}`} who="doctor" anim={doctor} loop={doctor === "idle"} ms={doctor === "idle" ? 800 : doctor === "attack" ? 480 : 320} className="battle-doctor" />}
        {fx && <div className={`battle-flash ${fx}`} aria-hidden="true" />}
        {shot && <div className={`battle-shot ${shot}`} style={{ backgroundImage: `url(${shot === "bolt" ? shotArt(weapon) : `./battle/${monster.id}-projectile.webp`})` }} />}
        {fight.result && (() => {
          const sc = score(fight), won = fight.result === "won", got = medal(wins), next = nextMedal(wins);
          return (
            <div className={`battle-result ${won ? "victory" : "defeat"}`} role="status">
              {won && <div className="confetti" aria-hidden="true">{sparks.map((p, i) => <i key={i} style={{ left: `${p.left}%`, animationDelay: `${(i % 8) * 0.08}s` }} />)}</div>}
              <Portrait />
              <small className="result-kicker">{tr(won ? "Victory" : "Defeat")}</small>
              <h2>{won ? trf("{name} defeated!", { name: monster.name }) : tr("You fainted…")}</h2>
              <div className="stars" aria-label={trf("{n} of 3 stars", { n: sc.stars })}>
                {[1, 2, 3].map((n) => <span key={n} className={n <= sc.stars ? "on" : ""} style={{ animationDelay: `${0.25 + n * 0.18}s` }}>★</span>)}
              </div>
              <dl className="result-stats">
                <div><dt>{tr("Correct")}</dt><dd>{sc.correct}/{sc.answered}</dd></div>
                <div><dt>{tr("Accuracy")}</dt><dd>{Math.round(sc.accuracy * 100)}%</dd></div>
                <div><dt>{tr("Hearts left")}</dt><dd>{Math.max(0, fight.hearts)}/{fight.maxHearts}</dd></div>
              </dl>
              <p className="result-reward">
                {paid.xp ? <>+{paid.xp} XP · <span className="gold">{trf("+{n} coins", { n: paid.coins })}</span></> : tr("No XP: you solved all these questions before")}
              </p>
              {won && (
                <div className="result-medal">
                  <span><b className={got?.toLowerCase()}>{got ? trf("{medal} medal", { medal: tr(got) }) : tr("No medal yet")}</b> · {trf(wins === 1 ? "{n} win" : "{n} wins", { n: wins })}</span>
                  {next && <span className="beast-next"><i style={{ width: `${(100 * wins) / next[1]}%` }} /></span>}
                  <small>{next ? trf("{n} more for {medal}", { n: next[1] - wins, medal: tr(next[0]) }) : tr("All medals earned")}</small>
                </div>
              )}
              <div className="result-actions">
                <button className="action" onClick={again}>{tr(won ? "Fight again" : "Try again")}</button>
                <button className="result-back" onClick={change}>{tr("Change battle")}</button>
                <a className="result-back" href="#game-arena">{tr("Back to Game Arena")}</a>
              </div>
            </div>
          );
        })()}
      </div>
      {!fight.result && (
        <div className={`battle-question${missed ? " missed" : ""}${q.mark ? " marked " + q.mark.level : ""}`}>
          <MarkStrip mark={q.mark} />
          <p dir="auto">{q.stem}</p>
          <div className="battle-choices">
            {q.choices.map((c, i) => hidden.includes(i) ? <button key={i} className="gone" disabled aria-label={tr("Removed answer")} /> : (
              <button key={i} disabled={busy || !ready} className={picked === i ? (i === q.correct ? "right" : "wrong") : missed && i === q.correct ? "right" : ""} onClick={(e) => choose(i, e.currentTarget)}>
                <i aria-hidden="true">{(missed || picked === i) && i === q.correct ? <Check /> : picked === i ? <X /> : "ABCD"[i]}</i><span dir="auto">{c}</span>
              </button>
            ))}
          </div>
          {source && !missed && <p className="battle-hint">{trf("Hint: see {lecture}.", { lecture: cite.lectureId })}</p>}
          {missed && (
            <div className="battle-missed" role="status">
              <p className="battle-roast">{monster.name}: {tr(roasts[fight.answered % roasts.length])}</p>
              <b>{tr("Correct answer:")} <bdi>{q.choices[q.correct]}</bdi></b>
              <span className="q-why">{q.explanation}</span>
              <button className="action" autoFocus onClick={missed}>{tr("Next")}</button>
            </div>
          )}
          <div className="battle-items" aria-label={tr("Helpers")}>
            {items.map((it) => {
              const n = owned[it.id];
              return (
                <button key={it.id} disabled={!n || busy || !ready} title={n ? tr(it.about) : `${tr(it.about)}. ${tr("Buy it in the Shop.")}`} onClick={() => use(it.id)}>
                  <img decoding="async" src={`./shop/${it.id}.webp`} alt="" /> <span>{tr(it.name)}</span> <b>{n}</b>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
