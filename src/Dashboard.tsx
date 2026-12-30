import { NoorSupport } from "./noor/Noor";
import { QuranCard } from "./quran/QuranCard";
import { grant } from "./wallet";
import { level } from "./levels";
import { LevelJourney } from "./LevelTrack";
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
  Gift,
  CircleAlert,
} from "lucide-react";
import { Bar, XP, Coins, Action } from "./ui";
import { type Demo } from "./demo";
import { t, tr } from "./i18n";
import { shown, trf } from "./hospital/words";
import { useContext, useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { Gift as GiftIcon } from "lucide-react";
import { Confetti } from "./Confetti";
import { giftCoins, giftSeconds, useGift } from "./dailyGift";
import { countdown } from "./missions/useMissions";
import { nextReset } from "./missions/missions";
import { backgroundArt, useCosmetics } from "./shop/cosmetics";
import { CardContext, playerId } from "./cloud/card";
import { Portrait } from "./avatar/Portrait";
import { playerLook } from "./avatar/colors";
import { readSamples } from "./focus/samples";
import { recordAnswer, studyAnalytics } from "./stats";
import { portrait } from "./hospital/people";
import { keepWard } from "./hospital/share";
import { answer, answeredToday, countRightDay, dailyReward, dayKey, giftDays, GIFT_DAYS, today } from "./dailyQuestion";
import { marked } from "./practice/bank";
import { drinks, type DrinkId } from "./wallet";
import { href } from "./navigation";
import { giftSeen, markGiftSeen, useCampusGift } from "./gift";
import { PlanCard } from "./planner/Planner";
import { useStudies } from "./studies/Studies";
import { cleanTitle, percent } from "./studies/progress";
import { openBook } from "./library/shelf";

// Daily gift: five minutes with MEDQUEST open. The ring fills as time passes; the message changes as the gift gets close.
// The gift card: an app-coloured rectangle with Accept / Not now. Accepting pays the coins and lets coins, pills and confetti
// fall from the top of the screen, onto the card and past it. Pure CSS; reduced motion keeps the card and drops the falling.
function GiftCard({ state, coins, accept, close }: { state: "offer" | "won"; coins: number; accept: () => void; close: () => void }) {
  const card = useRef<HTMLDivElement>(null);
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && close(); addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [close]);
  return (
    <div className="gift-modal" role="dialog" aria-modal="true" aria-labelledby="gift-title">
      {state === "won" && <Confetti target={card} />}
      <div className="gift-card" ref={card}>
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
  const { current } = studyAnalytics(readSamples(localStorage)), worn = useCosmetics().background, campus = useCampusGift(), [seen, setSeen] = useState(giftSeen);
  // Plain blue by default; the campus picture is a gift (src/gift.ts); a background worn from the Shop wins.
  const name = card ? `Dr. ${card.full_name.split(/\s+/).slice(0, 2).join(" ")}` : tr("Doctor");
  return (
    <article className={"hero row" + (worn || campus ? "" : " plain")} style={worn ? { "--scene": `url("${new URL(backgroundArt(worn), location.href)}")`, "--scene-position": "center", "--scene-mobile": "center" } as CSSProperties : bannerStyle("campus")}>
      <a className="portrait-link" href={href("Profile")} title={tr("Open your profile")}>
        <DoctorFrame badge={level(xp)}>
          <Portrait crop="face" look={playerLook(card)} className="" />
        </DoctorFrame>
      </a>
      <div className="player">
        <h2>{name}</h2>
        <div className="row cyan">
          <ShieldPlus /> {card ? `Year ${card.academic_year} · ${card.specialization || card.university || "Medical student"}` : tr("Medical student")}
        </div>
        <LevelJourney xp={xp} className="level-link">
          <div className="row level">
            <strong>Level {level(xp)}</strong>
            <XP xp={xp} />
          </div>
        </LevelJourney>
        <div className="row loot">
          <Flame color="#ff9152" fill="#ff7130" />
          {current} day streak <Coins />
        </div>
      </div>
      <GiftChip />
      {card && <small className="temp">{playerId(card.student_no)}</small>}
      {campus && !seen && (
        <button className="gift-note" onClick={() => { markGiftSeen(); setSeen(true); }}>
          <Gift /> Gift for finishing your first weekly challenges: the hospital campus card. Tap to dismiss.
        </button>
      )}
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
            <h3>{stop.lecture ? cleanTitle(stop.lecture.title) : `Page ${stop.page}`}</h3>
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
// Highlights you made in Practice show again after you answer, as a yellow line.
const Marked = ({ text, highlights }: { text: string; highlights: string[] }) => <>{marked(text, highlights).map((p, i) => (p.mark ? <mark key={i} className="pr-cue">{p.text}</mark> : p.text))}</>;
function Question() {
  const [t, setT] = useState(() => today(localStorage)), [now, setNow] = useState(Date.now), [day, setDay] = useState(dayKey), [help, setHelp] = useState(false), [days, setDays] = useState(() => giftDays(localStorage)), [gift, setGift] = useState<DrinkId | null>(null);
  // Ticks the "renews in" timer; a new day brings a new question without a reload.
  useEffect(() => {
    const id = setInterval(() => { setNow(Date.now()); if (dayKey() !== day) { setDay(dayKey()); setT(today(localStorage)); } }, 1000);
    return () => clearInterval(id);
  }, [day]);
  // Answered on another device meanwhile.
  useEffect(() => {
    const read = () => { setT(today(localStorage)); setDays(giftDays(localStorage)); };
    addEventListener("medquest:daily", read);
    return () => removeEventListener("medquest:daily", read);
  }, []);
  const renews = countdown(nextReset("daily", new Date(now)) - now);
  if (!t) return (
    <article className="question">
      <h2><CircleHelp />{tr("Daily Question")}</h2>
      <p>{answeredToday(localStorage) ? tr("You answered today's question on another device.") : tr("Your daily question comes from the questions you solve. Add questions in Practice or a question book in the Library.")}</p>
      <Action to="Practice">{tr("Practice")}</Action>
    </article>
  );
  const { q, choice } = t, done = choice !== undefined, right = choice === q.correct;
  function submit(i: number) {
    if (done) return;
    answer(localStorage, q, i);
    recordAnswer(localStorage, i === q.correct);
    if (i === q.correct) {
      grant(localStorage, dailyReward);
      const drink = countRightDay(localStorage);
      if (drink) grant(localStorage, { xp: 0, coins: 0, drink });
      setGift(drink); setDays(giftDays(localStorage));
    }
    setT({ q, choice: i });
  }
  return (
    <article className="question">
      <div className="split">
        <h2>
          <CircleHelp />
          {tr("Daily Question")}
        </h2>
        <span className="row">
          <b className="badge">+{dailyReward.coins} coins · +{dailyReward.xp} XP</b>
          <button className={`daily-help${help ? " on" : ""}`} aria-expanded={help} aria-label="How the daily question rewards work" onClick={() => setHelp(!help)}><CircleAlert /></button>
        </span>
      </div>
      {help && <p className="daily-info" role="note">Answer right on {GIFT_DAYS} different days and you get a free drink. Your progress: <b>{days} / {GIFT_DAYS}</b>. Every right answer also pays {dailyReward.coins} coins and {dailyReward.xp} XP.</p>}
      <div className="split">
        <small className="cyan">{q.source}</small>
        <small>Renews in {renews}</small>
      </div>
      <h4>{done ? <Marked text={q.stem} highlights={q.highlights} /> : q.stem}</h4>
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
            <strong>{right ? `Correct · +${dailyReward.coins} coins · +${dailyReward.xp} XP` : tr("Not this time, and that is okay. Every mistake is a step toward knowing it.")}</strong>
            {q.explanation && <><br /><Marked text={q.explanation} highlights={q.highlights} /></>}
            {gift && <><br /><b className="gold">Gift: {drinks[gift].name}! Ten right days. It is waiting in your Inventory.</b></>}
            {!right && <><br />{tr("Come on, let's practice it again.")}<br /><a className="action" href={href("Practice")}>{tr("Practice it now")}</a></>}
          </>
        ) : (
          "Choose one answer. One attempt a day."
        )}
      </p>
    </article>
  );
}
function Patient() {
  const [c] = useState(() => keepWard(localStorage, readSamples(localStorage).map((s) => s.completedAt), Date.now()));
  return (
    <article className="care">
      <div className="split">
        <h2>
          <HeartPulse />
          {tr("Patient Care")}
        </h2>
        <small>{tr(c.condition)}</small>
      </div>
      <div className="row patient">
        <i className="ward-face" role="img" aria-label={shown(c.patient).name} style={{ backgroundImage: portrait(c.patient, "stand").reverse().map((src) => `url(${src})`).join(", ") }} />
        <div>
          <h3>{shown(c.patient).name}</h3>
          <p>{c.died ? tr("Lost · a new patient is waiting") : c.complete ? tr("Recovered · ready to go home") : c.visitedToday ? tr("Visited today") : tr("Waiting for your visit today")}</p>
        </div>
      </div>
      <div className="split">
        {tr("Blood")} <b>{c.blood}%</b>
      </div>
      <Bar value={c.blood} label="Blood level" />
      <p>{trf("{done} of {length} care days done", { done: c.done, length: c.length })}</p>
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
      <QuranCard />
      <NoorSupport />
      <PlanCard />
      <StudyActivity />
      <Question />
      <Unlocks xp={demo.xp} />
      <Missions />
    </div>
  );
}
