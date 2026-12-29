import { readSamples } from "../focus/samples";
import { care, hospitalStats, readHistory, readWard } from "./care";
import { tr } from "../i18n";

// My Hospital tiles for the Statistics page. Patients count from the day the history log shipped.
export function HospitalStats() {
  const ward = readWard(localStorage), now = Date.now();
  const s = hospitalStats(readHistory(localStorage), ward && care(ward, readSamples(localStorage).map((x) => x.completedAt), now), now);
  const tiles: [string, string, string][] = [
    ["Days with a patient", String(s.days), "Days a patient was in your ward"],
    ["Patients discharged", String(s.discharged), "Recovered and went home"],
    ["Patients died", String(s.died), "Lost after too many missed days"],
  ];
  return (
    <section className="study-stats" aria-labelledby="hospital-stats-title">
      <h2 id="hospital-stats-title">{tr("My Hospital")}</h2>
      <div className="stats-grid">
        {tiles.map(([label, value, hint]) => (
          <div key={label} className="stat-tile" title={hint}>
            <span>{label}</span>
            <b>{value}</b>
            <small>{hint}</small>
          </div>
        ))}
      </div>
      <p className="avatar-note">{tr("Counted on this device. Patients from before this update were not recorded.")}</p>
    </section>
  );
}
