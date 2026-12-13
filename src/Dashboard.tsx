import { level } from "./wallet";
import { bannerStyle, DoctorFrame, PatientScene } from "./scene";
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
import { type Demo, options } from "./demo";
import { PlanCard } from "./planner/Planner";

function Player({ xp }: { xp: number }) {
  return (
    <article className="hero row" style={bannerStyle("campus")}>
      <DoctorFrame />
      <div className="player">
        <h2>Dr. Eyad Hassan</h2>
        <div className="row cyan">
          <ShieldPlus /> Senior Resident
        </div>
        <div className="row level">
          <strong>Level {level(xp)}</strong>
          <XP xp={xp} />
        </div>
        <div className="row loot">
          <Flame color="#ff9152" fill="#ff7130" />
          14 day streak <Coins />
        </div>
      </div>
      <small className="temp">Demo portrait</small>
    </article>
  );
}
function Learning({ show }: { show: (s: string) => void }) {
  return (
    <>
      <article className="study art">
        <h2>
          <BookOpen />
          Continue Studying
        </h2>
        <small className="cyan">Cardiology</small>
        <h3>Cardiac Cycle</h3>
        <p>Lecture 4 of 12</p>
        <div className="row lecture">
          <Bar value={65} label="Lecture progress" />
          65%
        </div>
        <Action to="My Studies">Continue Study</Action>
      </article>
      <article className="ai art">
        <h2>
          <Sparkles />
          Professor AI
        </h2>
        <p>Your personal medical tutor · Local demo</p>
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
function Question({ demo: d }: { demo: Demo }) {
  return (
    <article className="question">
      <div className="split">
        <h2>
          <CircleHelp />
          Daily Question
        </h2>
        <b className="badge">+10 XP</b>
      </div>
      <h4>Which valve lies between the left atrium and the left ventricle?</h4>
      <div className="answers">
        {options.map((s, i) => (
          <button
            key={s}
            disabled={!!d.answer}
            className={d.answer && !i ? "right" : s === d.answer ? "wrong" : ""}
            onClick={() => d.submit(s)}
          >
            <b>{"ABCD"[i]}</b>
            {s}
            {d.answer === s && <Check />}
          </button>
        ))}
      </div>
      <p role="status">
        {d.answer ? (
          <>
            <strong>
              {d.correct ? "Correct · +10 XP" : "Incorrect · No XP earned"}
            </strong>
            <br />
            The mitral valve allows blood to flow from the left atrium into the
            left ventricle and closes during ventricular contraction to prevent
            backflow.
          </>
        ) : (
          "Choose one answer. One attempt in this demo."
        )}
      </p>
    </article>
  );
}
function Patient() {
  return (
    <article className="care">
      <div className="split">
        <h2>
          <HeartPulse />
          Patient Care
        </h2>
        <small>Preview</small>
      </div>
      <div className="row patient">
        <PatientScene />
        <div>
          <h3>Omar Mansour</h3>
          <p>Pneumonia · Simulated case</p>
        </div>
      </div>
      <div className="split">
        Recovery <b>57%</b>
      </div>
      <Bar value={57} label="Recovery" />
      <p>3 of 7 days left &nbsp; · &nbsp; 8 h focused care</p>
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
      <Question demo={demo} />
      <Unlocks xp={demo.xp} />
      <Missions />
    </div>
  );
}
