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
import { readSamples } from "./focus/samples";
import { logDay, readLog, studyAnalytics, weekdays } from "./stats";
import { tr } from "./i18n";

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
          {list.some((x) => x.done && !x.claimed) && <span className="ready-tag">{tr("Claim")}</span>}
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
    <a className="missions" href={href("Missions")} aria-label={tr("Open Missions")}>
      <article>
        <h2>
          <Target />
          {tr("Missions")}
        </h2>
        {show("daily")}
        {show("weekly")}
        <span className="see-more">{tr("See more")} <ArrowRight /></span>
      </article>
    </a>
  );
}
const unlocks = [
  { type: tr("Arcade mode"), name: "Pulse Rush", icon: Gamepad2 },
  { type: tr("Hospital dept."), name: "Cardiology", icon: Hospital },
  { type: tr("Shop cosmetic"), name: "Midnight Scrubs", icon: Shirt },
];
export function Unlocks({ xp }: { xp: number }) {
  const progress = ((xp % nextLevelXP) / nextLevelXP) * 100, next = level(xp) + 1;
  return (
    <article className="unlock">
      <div className="split">
        <h2>
          <Lock />
          {tr("Next Level Unlock")}
        </h2>
        <small>{tr("Preview")}</small>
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
  const { week, current } = studyAnalytics(readSamples(localStorage)), log = readLog(localStorage);
  const days = week.map((d) => log[logDay(d.date)]).filter(Boolean),
    answers = days.reduce((n, d) => n + d.answers, 0), correct = days.reduce((n, d) => n + d.correct, 0),
    minutes = week.reduce((n, d) => n + d.minutes, 0), top = Math.max(60, ...week.map((d) => d.minutes));
  return (
    <article className="activity">
      <div className="split">
        <h2>
          <Activity />
          {tr("Study Activity")}
        </h2>
        <p>{tr("Last 7 days")}</p>
      </div>
      <div className="stats">
        {[
          ["Focus", "Focused time", +(minutes / 60).toFixed(1) + " h"],
          ["Questions", "Questions answered", answers],
          ["Accuracy", "Answer accuracy", answers ? Math.round((correct / answers) * 100) + "%" : "—"],
          ["Streak", "Study days in a row", current + (current === 1 ? " day" : " days")],
        ].map(([name, title, value]) => (
          <div key={name} title={String(title)}>
            <strong>{value}</strong>
            <p>{name}</p>
          </div>
        ))}
      </div>
      <figure>
        <figcaption>{tr("Focused hours")}</figcaption>
        <div className="week">
          {week.map((d) => (
            <div key={d.date.getTime()}>
              <b>{+(d.minutes / 60).toFixed(1)}h</b>
              <i style={{ height: (d.minutes / top) * 48 }} />
              {weekdays[d.date.getDay()].slice(0, 3)}
            </div>
          ))}
        </div>
      </figure>
    </article>
  );
}
