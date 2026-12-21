import { level, solve } from "./wallet";
import { bannerStyle, DoctorFrame } from "./scene";
import { Missions, StudyActivity, Unlocks } from "./Progression";
import {
  BookOpen,
  Sparkles,
  Flame,
  ShieldPlus,
  HeartPulse,
  CircleHelp,
  MessageCircle,
  Upload,
  History,
  Check,
} from "lucide-react";
import { Bar, XP, Coins, Action } from "./ui";
import { type Demo } from "./demo";
import { t, tr } from "./i18n";
import { useContext, useEffect, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { Gift as GiftIcon } from "lucide-react";
import { giftCoins, giftSeconds, useGift } from "./gift";
import { backgroundArt, useCosmetics } from "./shop/cosmetics";
import { CardContext, playerId } from "./cloud/card";
import { Portrait } from "./avatar/Portrait";
import { playerLook } from "./avatar/colors";
import { readSamples } from "./focus/samples";
import { recordAnswer, studyAnalytics } from "./stats";
import { care, readWard } from "./hospital/care";
import { answer, dayKey, today } from "./dailyQuestion";
import { PlanCard } from "./planner/Planner";
import { useStudies } from "./studies/Studies";
import { percent } from "./studies/progress";
import { openBook } from "./library/shelf";

// Daily gift: five minutes with MEDQUEST open. The ring fills as time passes; the message changes as the gift gets close.
// The gift card: an app-coloured rectangle with Accept / Not now. Accepting pays the coins and lets coins, pills and confetti
// fall from the top of the screen, onto the card and past it. Pure CSS; reduced motion keeps the card and drops the falling.
const rain = Array.from({ length: 44 }, (_, i) => ({ l: (i * 23 + 5) % 100, k: i % 7 === 0 ? "pill" : i % 4 === 0 ? "coin" : "bit", c: ["var(--gold)", "var(--cyan)", "var(--mint)", "var(--violet)", "#ff7a8a"][i % 5], t: (i % 11) * 110, d: 1800 + (i * 97) % 1400, r: (i * 53) % 360 }));
function GiftCard({ state, coins, accept, close }: { state: "offer" | "won"; coins: number; accept: () => void; close: () => void }) {
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && close(); addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [close]);
  return (
    <div className="gift-modal" role="dialog" aria-modal="true" aria-labelledby="gift-title">
      {state === "won" && <div className="gift-rain" aria-hidden="true">{rain.map((q, i) => <i key={i} className={"rain " + q.k} style={{ left: `${q.l}%`, "--c": q.c, "--r": `${q.r}deg`, animationDelay: `${q.t}ms`, animationDuration: `${q.d}ms` } as CSSProperties} />)}</div>}
      <div className="gift-card">
        <GiftIcon />
        <h2 id="gift-title">{state === "won" ? `+${coins} coins` : t("Your daily gift")}</h2>
        <p>{state === "won" ? t("Added to your coins. A new gift is waiting tomorrow.") : `You studied here for 5 minutes. Take ${giftCoins} coins.`}</p>
        <div className="row gift-actions">
          {state === "won" ? <button className="action" autoFocus onClick={close}>{t("Continue")}</button> : <>
            <button className="action" autoFocus onClick={accept}>{t("Accept")}</button>
            <button className="gift-no" onClick={close}>{t("Not now")}</button>
          </>}
        </div>
      </div>
    </div>
  );
}
function GiftChip() {
  const { gift, claim } = useGift(), [won, setWon] = useState(0), [card, setCard] = useState(false);
  const ready = !gift.claimed && gift.secs >= giftSeconds, left = giftSeconds - gift.secs, p = Math.round((gift.secs / giftSeconds) * 100);
  const accept = () => { const c = claim(); if (c > 0) setWon(c); };
  const modal = card && createPortal(<GiftCard state={gift.claimed ? "won" : "offer"} coins={won} accept={accept} close={() => setCard(false)} />, document.body);
  if (gift.claimed) return <>{modal}<div className="gift done" role="status"><GiftIcon /><span><b>{won ? `+${won} coins` : t("Gift opened")}</b><small>{t("A new gift is waiting tomorrow")}</small></span></div></>;
  if (ready) return <>{modal}<button className="gift ready" onClick={() => setCard(true)}><GiftIcon /><span><b>{t("Your gift is ready")}</b><small>{t("Tap to open it")}</small></span></button></>;
  return (
    <div className="gift" role="status" style={{ "--p": `${p}%` } as CSSProperties}>
      <i className="gift-ring"><GiftIcon /></i>
      <span><b>{p >= 80 ? t("Almost there") : p >= 50 ? t("Halfway to your gift") : t("A gift is waiting for you")}</b>
        <small>{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")} of studying here · {giftCoins} coins</small></span>
    </div>
  );
}
function Player({ xp }: { xp: number }) {
  const account = useContext(CardContext), card = account?.card;
  const { current } = studyAnalytics(readSamples(localStorage)), worn = useCosmetics().background;
  const name = card ? `Dr. ${card.full_name.split(/\s+/).slice(0, 2).join(" ")}` : tr("Doctor");
  return (
    <article className="hero row" style={worn ? { "--scene": `url("${new URL(backgroundArt(worn), location.href)}")`, "--scene-position": "center", "--scene-mobile": "center" } as CSSProperties : bannerStyle("campus")}>
      <DoctorFrame badge={level(xp)}>
        <Portrait crop="head" look={playerLook(card)} className="" />
      </DoctorFrame>
      <div className="player">
        <h2>{name}</h2>
        <div className="row cyan">
          <ShieldPlus /> {card ? `Year ${card.academic_year} · ${card.specialization || card.university || "Medical student"}` : tr("Medical student")}
        </div>
        <div className="row level">
          <strong>Level {level(xp)}</strong>
          <XP xp={xp} />
        </div>
        <div className="row loot">
          <Flame color="#ff9152" fill="#ff7130" />
          {current} day streak <Coins />
        </div>
      </div>
      <GiftChip />
      {card && <small className="temp">{playerId(card.student_no)}</small>}
    </article>
  );
}
function Learning({ show }: { show: (s: string) => void }) {
  const { stop } = useStudies();
  return (
    <>
      <article className="study art">
        <h2>
          <BookOpen />
          {tr("Continue Studying")}
        </h2>
        {stop ? (
          <>
            <small className="cyan">{stop.subject ?? stop.file.name.replace(/\.pdf$/i, "")}</small>
            <h3>{stop.lecture?.title ?? `Page ${stop.page}`}</h3>
            {stop.lecture && <p>Lecture {stop.number} of {stop.total}</p>}
            {stop.lecture && <div className="row lecture">
              <Bar value={percent(stop.lecture.read, stop.lecture.pages)} label="Lecture progress" />
              {percent(stop.lecture.read, stop.lecture.pages)}%
            </div>}
            <button className="action row" onClick={() => openBook(stop.file.id, stop.page)}>{tr("Continue Study")}</button>
          </>
        ) : (
          <>
            <p>{tr("Add your books in the Library, then pick up from the last page you read.")}</p>
            <Action to="My Studies">{tr("My Studies")}</Action>
          </>
        )}
      </article>
      <article className="ai art">
        <h2>
          <Sparkles />
          {tr("Professor AI")}
        </h2>
        <p>{tr("Your personal medical tutor")}</p>
        <div className="prompts">
          <button
            className="action"
            onClick={() => show("Start study session")}
          >
            <Sparkles />
            {tr("Start study session")}
          </button>
          {[
            "Explain a medical topic",
            "Upload lecture",
            "Continue previous conversation",
          ].map((s, i) => {
            const Icon = [MessageCircle, Upload, History][i];
            return (
              <button className="prompt" key={s} onClick={() => show(s)}>
                <Icon />
                {s}
              </button>
            );
          })}
        </div>
      </article>
    </>
  );
}
function Question() {
  const [t, setT] = useState(() => today(localStorage)), [xp, setXp] = useState(0);
  if (!t) return (
    <article className="question">
      <h2><CircleHelp />{tr("Daily Question")}</h2>
      <p>{tr("Your daily question comes from what you study. Add questions in Practice or a question book in the Library.")}</p>
      <Action to="Practice">{tr("Practice")}</Action>
    </article>
  );
  const { q, choice } = t, done = choice !== undefined, right = choice === q.correct;
  function submit(i: number) {
    if (done) return;
    answer(localStorage, q, i);
    recordAnswer(localStorage, i === q.correct);
    if (i === q.correct) setXp(solve(localStorage, `daily:${dayKey()}`));
    setT({ q, choice: i });
  }
  return (
    <article className="question">
      <div className="split">
        <h2>
          <CircleHelp />
          {tr("Daily Question")}
        </h2>
        <b className="badge">{tr("+10 XP")}</b>
      </div>
      <small className="cyan">{q.source}</small>
      <h4>{q.stem}</h4>
      <div className="answers">
        {q.choices.map((s, i) => (
          <button
            key={i}
            disabled={done}
            className={done && i === q.correct ? "right" : i === choice ? "wrong" : ""}
            onClick={() => submit(i)}
          >
            <b>{"ABCDEF"[i]}</b>
            {s}
            {choice === i && <Check />}
          </button>
        ))}
      </div>
      <p role="status">
        {done ? (
          <>
            <strong>{right ? `Correct${xp ? ` · +${xp} XP` : ""}` : "Incorrect · No XP earned"}</strong>
            {q.explanation && <><br />{q.explanation}</>}
          </>
        ) : (
          "Choose one answer. One attempt a day."
        )}
      </p>
    </article>
  );
}
function Patient() {
  const c = care(readWard(localStorage), readSamples(localStorage).map((s) => s.completedAt), Date.now());
  return (
    <article className="care">
      <div className="split">
        <h2>
          <HeartPulse />
          {tr("Patient Care")}
        </h2>
        <small>{c.condition}</small>
      </div>
      <div className="row patient">
        <i className="ward-face" role="img" aria-label={c.patient.name} style={{ backgroundImage: `url(/hospital/${c.patient.sex}_awake.webp)` }} />
        <div>
          <h3>{c.patient.name}</h3>
          <p>{c.died ? "Lost · a new patient is waiting" : c.complete ? "Recovered · ready to go home" : c.visitedToday ? tr("Visited today") : tr("Waiting for your visit today")}</p>
        </div>
      </div>
      <div className="split">
        {tr("Blood")} <b>{c.blood}%</b>
      </div>
      <Bar value={c.blood} label="Blood level" />
      <p>{c.done} of {c.length} care days done</p>
      <Action to="My Hospital">{tr("Visit Hospital")}</Action>
    </article>
  );
}
export default function Dashboard({
  demo,
  show,
}: {
  demo: Demo;
  show: (s: string) => void;
}) {
  return (
    <div className="grid">
      <Player xp={demo.xp} />
      <Learning show={show} />
      <Patient />
      <PlanCard />
      <StudyActivity />
      <Question />
      <Unlocks xp={demo.xp} />
      <Missions />
    </div>
  );
}
