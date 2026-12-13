import { useState } from "react";
import { StudyStats } from "./StudyStats";
import { StudyCharts, type Range } from "./StudyCharts";
import "./card.css";

const ranges: [Range, string, number][] = [["week", "Week", 7], ["month", "Month", 30], ["year", "Year", 365]];

// Sidebar Personal > Statistics: study totals for the picked range, streaks, charts and the heatmap.
export function Statistics() {
  const [range, setRange] = useState<Range>("week");
  const days = ranges.find(([r]) => r === range)![2], now = new Date();
  const since = new Date(now.getFullYear(), now.getMonth(), now.getDate() - days + 1).getTime();
  return (
    <>
      <div className="stats-range" role="group" aria-label="Time range">
        {ranges.map(([r, label]) => (
          <button key={r} type="button" aria-pressed={range === r} onClick={() => setRange(r)}>{label}</button>
        ))}
      </div>
      <StudyStats since={since} />
      <StudyCharts range={range} />
    </>
  );
}
