import {
  Activity,
  Gamepad2,
  Hospital,
  Shirt,
  Target,
  Lock,
  Sun,
  CalendarDays,
  ArrowRight,
} from "lucide-react";
import { Bar } from "./ui";
import { href } from "./navigation";
import { useMissions, countdown } from "./missions/useMissions";
import { amount } from "./missions/Missions.tsx";
import "./missions/missions.css";
import { nextLevelXP } from "./demo";
import { level } from "./wallet";

const hours = [1, 2, 1, 0, 2, 1, 2];
const total = hours.reduce((a, b) => a + b, 0);
// Dashboard card: the first open daily and weekly mission; anywhere on it opens the Missions page.
export function Missions() {
  const all = useMissions();
  const show = (period: "daily" | "weekly") => {
    const list = all[period], m = list.find((x) => x.done && !x.claimed) ?? list.find((x) => !x.claimed) ?? list[0];
    return (
      <section key={period}>
        <small className="row">
          {period === "daily" ? <Sun /> : <CalendarDays />}
          {period === "daily" ? "Daily" : "Weekly"}
          {list.some((x) => x.done && !x.claimed) && <span className="ready-tag">Claim</span>}
          <span className="mission-when">{countdown(all.left(period))}</span>
        </small>
        <div className="split">
          {m.title}
          <b>{amount(m)}</b>
        </div>
        <Bar value={(100 * m.progress) / m.goal} label={`${period} ${m.title}`} />
      </section>
    );
  };
  return (
    <a className="missions" href={href("Missions")} aria-label="Open Missions">
      <article>
        <h2>
          <Target />
          Missions
        </h2>
        {show("daily")}
        {show("weekly")}
        <span className="see-more">See more <ArrowRight /></span>
      </article>
    </a>
  );
}
const unlocks = [
  { type: "Arcade mode", name: "Pulse Rush", icon: Gamepad2 },
  { type: "Hospital dept.", name: "Cardiology", icon: Hospital },
  { type: "Shop cosmetic", name: "Midnight Scrubs", icon: Shirt },
];
export function Unlocks({ xp }: { xp: number }) {
  const progress = ((xp % nextLevelXP) / nextLevelXP) * 100, next = level(xp) + 1;
  return (
    <article className="unlock">
      <div className="split">
        <h2>
          <Lock />
          Next Level Unlock
        </h2>
        <small>Preview</small>
      </div>
      <p>
        Reach Level {next} · {(nextLevelXP - (xp % nextLevelXP)).toLocaleString("en-US")} XP to go
      </p>
      <div className="rewards">
        {unlocks.map(({ type, name, icon: Icon }) => (
          <div className="reward" key={type}>
            <Icon />
            <div>
              <p>{type}</p>
              <strong>{name}</strong>
            </div>
            <div className="requirement">
              <div className="split">
                Level {next} <b>{Math.floor(progress)}%</b>
              </div>
              <Bar value={progress} label={name + " level progress"} />
            </div>
          </div>
        ))}
      </div>
    </article>
  );
}
export function StudyActivity() {
  return (
    <article className="activity">
      <div className="split">
        <h2>
          <Activity />
          Study Activity
        </h2>
        <p>This week · Demo</p>
      </div>
      <div className="stats">
        {["Focus", "Questions", "Accuracy", "Flashcards"].map((name, i) => (
          <div
            key={name}
            title={
              [
                "Focused time",
                "Questions answered",
                "Answer accuracy",
                "Flashcards reviewed",
              ][i]
            }
          >
            <strong>{[total + " h", 126, "84%", 88][i]}</strong>
            <p>{name}</p>
          </div>
        ))}
      </div>
      <figure>
        <figcaption>Focused hours</figcaption>
        <div className="week">
          {hours.map((v, i) => (
            <div key={i}>
              <b>{v}h</b>
              <i style={{ height: v * 16 }} />
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][i]}
            </div>
          ))}
        </div>
      </figure>
    </article>
  );
}
