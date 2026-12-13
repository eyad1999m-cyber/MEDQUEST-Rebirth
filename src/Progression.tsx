import {
  Activity,
  Gamepad2,
  Hospital,
  Shirt,
  Target,
  Lock,
  Sun,
  CalendarDays,
} from "lucide-react";
import { Bar } from "./ui";
import { nextLevelXP } from "./demo";
import { level } from "./wallet";

const hours = [1, 2, 1, 0, 2, 1, 2];
const total = hours.reduce((a, b) => a + b, 0);
const missions = [
  { period: "Daily", goal: "Review flashcards", count: 12, max: 20, icon: Sun },
  {
    period: "Weekly",
    goal: "Focus hours",
    count: total,
    max: 12,
    icon: CalendarDays,
  },
];
export function Missions() {
  return (
    <article className="missions">
      <h2>
        <Target />
        Missions
      </h2>
      {missions.map(({ period, goal, count, max, icon: Icon }) => (
        <section key={period}>
          <small className="row">
            <Icon />
            {period}
          </small>
          <div className="split">
            {goal}
            <b>
              {count} / {max}
            </b>
          </div>
          <Bar value={(100 * count) / max} label={period + " " + goal} />
        </section>
      ))}
    </article>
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
