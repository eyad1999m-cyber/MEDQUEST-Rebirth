import { readSamples } from "../focus/samples";
import { hours, readAnswers, studyStats } from "../stats";

// Study Statistics under the student card. Reads this browser's Focus Lab samples and answer log.
export function StudyStats() {
  const s = studyStats(readSamples(localStorage), readAnswers(localStorage));
  const tiles: [string, string, string][] = [
    ["Total study hours", hours(s.minutes), "All finished Focus Lab samples"],
    ["Total study days", String(s.days), "Days with at least one sample"],
    ["Longest session", s.longest ? hours(s.longest) : "—", "Your longest single sample"],
    ["Average daily study", s.days ? hours(s.dailyAverage) : "—", "On the days you studied"],
    ["Total lectures", "—", "Counts book lectures once Book topics is merged"],
    ["Total questions", String(s.questions), "Desk Rush and Monster Battle"],
    ["Correct answers", String(s.correct), "Answered correctly"],
    ["Accuracy", s.accuracy === null ? "—" : `${Math.round(s.accuracy * 100)}%`, "Correct out of answered"],
  ];
  return (
    <section className="study-stats" aria-labelledby="study-stats-title">
      <h2 id="study-stats-title">Study statistics</h2>
      <div className="stats-grid">
        {tiles.map(([label, value, hint]) => (
          <div key={label} className="stat-tile" title={hint}>
            <span>{label}</span>
            <b>{value}</b>
            <small>{hint}</small>
          </div>
        ))}
      </div>
      <p className="avatar-note">Counted on this device. Questions count from today.</p>
    </section>
  );
}
