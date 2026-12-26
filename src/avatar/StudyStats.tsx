import type { ReactNode } from "react";
import { readSamples } from "../focus/samples";
import { hours, readAnswers, studyStats } from "../stats";
import { readMarks } from "../studies/progress";
import { tr } from "../i18n";

// Study Statistics (Profile and the Statistics page). Reads this browser's Focus Lab samples and answer log.
// `since`: only samples finished from then on; questions have no dates yet, so they stay all-time.
export function StudyStats({ since = 0, children }: { since?: number; children?: ReactNode }) {
  const s = studyStats(readSamples(localStorage).filter((x) => x.completedAt >= since), readAnswers(localStorage));
  const lectures = Object.values(readMarks(localStorage)).filter((m) => m.studied && m.studied >= since).length;
  const tiles: [string, string, string][] = [
    ["Total study hours", hours(s.minutes), "All finished Focus Lab samples"],
    ["Total study days", String(s.days), "Days with at least one sample"],
    ["Longest session", s.longest ? hours(s.longest) : "—", "Your longest single sample"],
    ["Average daily study", s.days ? hours(s.dailyAverage) : "—", "On the days you studied"],
    ["Total lectures", String(lectures), "Lectures you marked as studied in My Studies"],
    ["Total questions", String(s.questions), since ? tr("All time, Desk Rush and Monster Battle") : tr("Desk Rush and Monster Battle")],
    ["Correct answers", String(s.correct), "Answered correctly"],
    ["Accuracy", s.accuracy === null ? "—" : `${Math.round(s.accuracy * 100)}%`, "Correct out of answered"],
  ];
  return (
    <section className="study-stats" aria-labelledby="study-stats-title">
      <h2 id="study-stats-title">{tr("Study statistics")}</h2>
      <div className="stats-grid">
        {tiles.map(([label, value, hint]) => (
          <div key={label} className="stat-tile" title={hint}>
            <span>{label}</span>
            <b>{value}</b>
            <small>{hint}</small>
          </div>
        ))}
      </div>
      <p className="avatar-note">{tr("Counted on this device.")}</p>
      {children}
    </section>
  );
}
