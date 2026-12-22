import { useState } from "react";
import { Flame, Trophy } from "lucide-react";
import { readSamples } from "../focus/samples";
import { motivation, readAnswers, studyAnalytics, studyStats } from "../stats";
import { HospitalStats } from "../hospital/HospitalStats";
import { StudyStats } from "./StudyStats";
import { StudyCharts, type Range } from "./StudyCharts";
import "./card.css";
import { tr } from "../i18n";

const ranges: [Range, string, number][] = [["week", "Week", 7], ["month", "Month", 30], ["year", "Year", 365]];
const greeting = (h: number) => (h < 5 ? tr("Late night, doctor") : h < 12 ? tr("Good morning, doctor") : h < 18 ? tr("Good afternoon, doctor") : tr("Good evening, doctor"));

// Sidebar Personal > Statistics: a motivation banner, study totals for the picked range, streaks, charts and the heatmap.
export function Statistics() {
  const [range, setRange] = useState<Range>("week");
  const days = ranges.find(([r]) => r === range)![2], now = new Date();
  const since = new Date(now.getFullYear(), now.getMonth(), now.getDate() - days + 1).getTime();
  const samples = readSamples(localStorage), a = studyAnalytics(samples, now);
  const m = motivation(a, studyStats(samples, readAnswers(localStorage)).accuracy, now);
  return (
    <div className="stats-page">
      <section className="stats-hero" aria-live="polite">
        <div>
          <span className="stats-eyebrow">{greeting(now.getHours())}</span>
          <h2>{m.title}</h2>
          <p>{m.line}</p>
        </div>
        <div className="stats-streak" aria-label={`Current streak ${a.current} days, best ${a.longest} days`}>
          <Flame className={a.current ? "lit" : ""} aria-hidden="true" />
          <b>{a.current}</b>
          <span>{tr("day streak")}</span>
          <small><Trophy aria-hidden="true" /> Best {a.longest}</small>
        </div>
      </section>
      <div className="stats-range" role="group" aria-label={tr("Time range")}>
        {ranges.map(([r, label]) => (
          <button key={r} type="button" aria-pressed={range === r} onClick={() => setRange(r)}>{label}</button>
        ))}
      </div>
      <StudyStats since={since} />
      <StudyCharts range={range} />
      <HospitalStats />
    </div>
  );
}
