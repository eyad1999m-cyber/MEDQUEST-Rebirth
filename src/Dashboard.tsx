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
} from "lucide-react";
import { Bar, XP, Coins, Action } from "./ui";
import { type Demo } from "./demo";
import { useContext, useEffect, useState, type CSSProperties } from "react";
import { countdown } from "./missions/useMissions";
import { nextReset } from "./missions/missions";
import { backgroundArt, useCosmetics } from "./shop/cosmetics";
import { CardContext, playerId } from "./cloud/card";
import { Portrait } from "./avatar/Portrait";
import { playerLook } from "./avatar/colors";
import { readSamples } from "./focus/samples";
import { recordAnswer, studyAnalytics } from "./stats";
import { care, readWard } from "./hospital/care";
import { answer, dailyReward, dayKey, today } from "./dailyQuestion";
import { href } from "./navigation";
import { giftSeen, markGiftSeen, useCampusGift } from "./gift";
import { PlanCard } from "./planner/Planner";
import { useStudies } from "./studies/Studies";
import { percent } from "./studies/progress";
import { openBook } from "./library/shelf";

function Player({ xp }: { xp: number }) {
  const account = useContext(CardContext), card = account?.card;
  const { current } = studyAnalytics(readSamples(localStorage)), worn = useCosmetics().background, campus = useCampusGift(), [seen, setSeen] = useState(giftSeen);
  // Plain blue by default; the campus picture is a gift (src/gift.ts); a background worn from the Shop wins.
  const name = card ? `Dr. ${card.full_name.split(/\s+/).slice(0, 2).join(" ")}` : "Doctor";
  return (
    <article className={"hero row" + (worn || campus ? "" : " plain")} style={worn ? { "--scene": `url("${new URL(backgroundArt(worn), location.href)}")`, "--scene-position": "center", "--scene-mobile": "center" } as CSSProperties : bannerStyle("campus")}>
      <a className="portrait-link" href={href("Profile")} title="Open your profile">
        <DoctorFrame badge={level(xp)}>
          <Portrait crop="face" look={playerLook(card)} className="" />
        </DoctorFrame>
      </a>
      <div className="player">
        <h2>{name}</h2>
        <div className="row cyan">
          <ShieldPlus /> {card ? `Year ${card.academic_year} · ${card.specialization || card.university || "Medical student"}` : "Medical student"}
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
          Continue Studying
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
            <button className="action row" onClick={() => openBook(stop.file.id, stop.page)}>Continue Study</button>
          </>
        ) : (
          <>
            <p>Add your books in the Library, then pick up from the last page you read.</p>
            <Action to="My Studies">My Studies</Action>
          </>
        )}
      </article>
      <article className="ai art">
        <h2>
          <Sparkles />
          Professor AI
        </h2>
        <p>Your personal medical tutor</p>
        <div className="prompts">
          <button
            className="action"
            onClick={() => show("Start study session")}
          >
            <Sparkles />
            Start study session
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
  const [t, setT] = useState(() => today(localStorage)), [now, setNow] = useState(Date.now), [day, setDay] = useState(dayKey);
  // Ticks the "renews in" timer; a new day brings a new question without a reload.
  useEffect(() => {
    const id = setInterval(() => { setNow(Date.now()); if (dayKey() !== day) { setDay(dayKey()); setT(today(localStorage)); } }, 1000);
    return () => clearInterval(id);
  }, [day]);
  const renews = countdown(nextReset("daily", new Date(now)) - now);
  if (!t) return (
    <article className="question">
      <h2><CircleHelp />Daily Question</h2>
      <p>Your daily question comes from the questions you solve. Add questions in Practice or a question book in the Library.</p>
      <Action to="Practice">Practice</Action>
    </article>
  );
  const { q, choice } = t, done = choice !== undefined, right = choice === q.correct;
  function submit(i: number) {
    if (done) return;
    answer(localStorage, q, i);
    recordAnswer(localStorage, i === q.correct);
    if (i === q.correct) grant(localStorage, dailyReward);
    setT({ q, choice: i });
  }
  return (
    <article className="question">
      <div className="split">
        <h2>
          <CircleHelp />
          Daily Question
        </h2>
        <b className="badge">+{dailyReward.coins} coins · +{dailyReward.xp} XP</b>
      </div>
      <div className="split">
        <small className="cyan">{q.source}</small>
        <small>Renews in {renews}</small>
      </div>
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
            <strong>{right ? `Correct · +${dailyReward.coins} coins · +${dailyReward.xp} XP` : "Incorrect · No reward"}</strong>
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
          Patient Care
        </h2>
        <small>{c.condition}</small>
      </div>
      <div className="row patient">
        <i className="ward-face" role="img" aria-label={c.patient.name} style={{ backgroundImage: `url(/hospital/${c.patient.sex}_awake.webp)` }} />
        <div>
          <h3>{c.patient.name}</h3>
          <p>{c.died ? "Lost · a new patient is waiting" : c.complete ? "Recovered · ready to go home" : c.visitedToday ? "Visited today" : "Waiting for your visit today"}</p>
        </div>
      </div>
      <div className="split">
        Blood <b>{c.blood}%</b>
      </div>
      <Bar value={c.blood} label="Blood level" />
      <p>{c.done} of {c.length} care days done</p>
      <Action to="My Hospital">Visit Hospital</Action>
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
