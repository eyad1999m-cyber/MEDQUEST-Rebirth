import { readSamples } from "../focus/samples";
import { hours, studyAnalytics, weekdays } from "../stats";
import { tr } from "../i18n";

const short = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleDateString("en", o);
const hourLabel = (h: number) => `${h % 12 || 12}:00 ${h < 12 ? "AM" : "PM"}`;

// One-series bar chart: thin bars from a shared baseline, a <title> tooltip per bar.
function Bars({ title, data }: { title: string; data: { label: string; tip: string; minutes: number }[] }) {
  const max = Math.max(60, ...data.map((d) => d.minutes)), w = 100 / data.length;
  return (
    <figure className="study-chart">
      <figcaption>{title}</figcaption>
      <svg viewBox="0 0 100 60" preserveAspectRatio="none" role="img" aria-label={`${title}: ${data.map((d) => `${d.tip} ${hours(d.minutes)}`).join(", ")}`}>
        <line x1="0" x2="100" y1="50" y2="50" className="chart-base" />
        {data.map((d, i) => (
          <g key={i}>
            <title>{`${d.tip}: ${hours(d.minutes)}`}</title>
            <rect className="chart-hit" x={i * w} width={w} height="60" />
            {d.minutes > 0 && <rect className="chart-bar" x={i * w + w * 0.25} width={w * 0.5} y={50 - (48 * d.minutes) / max} height={(48 * d.minutes) / max} rx="0.8" />}
          </g>
        ))}
      </svg>
      <div className="chart-labels">{data.map((d, i) => <span key={i}>{d.label}</span>)}</div>
    </figure>
  );
}

const level = (m: number | null) => (m === null ? "future" : m === 0 ? 0 : m < 30 ? 1 : m < 60 ? 2 : m < 120 ? 3 : 4);

export type Range = "week" | "month" | "year";
export function StudyCharts({ range }: { range: Range }) {
  const a = studyAnalytics(readSamples(localStorage));
  const tiles: [string, string, string][] = [
    ["Current study streak", `${a.current} day${a.current === 1 ? "" : "s"}`, "Days in a row, up to today"],
    ["Longest study streak", `${a.longest} day${a.longest === 1 ? "" : "s"}`, "Your best run of study days"],
    ["Best study day", a.bestDay === null ? "—" : weekdays[a.bestDay], "Weekday with the most study time"],
    ["Most productive hour", a.bestHour === null ? "—" : hourLabel(a.bestHour), "Hour your sessions start most"],
  ];
  return (
    <section className="study-stats" aria-labelledby="study-analytics-title">
      <h2 id="study-analytics-title">{tr("Visual analytics")}</h2>
      <div className="stats-grid">
        {tiles.map(([label, value, hint]) => (
          <div key={label} className="stat-tile" title={hint}>
            <span>{label}</span>
            <b>{value}</b>
            <small>{hint}</small>
          </div>
        ))}
      </div>
      <div className="study-charts">
        {range === "week" && <Bars title={tr("This week")} data={a.week.map((d) => ({ label: short(d.date, { weekday: "narrow" }), tip: short(d.date, { weekday: "long", day: "numeric", month: "short" }), minutes: d.minutes }))} />}
        {range === "month" && <Bars title={tr("Last 30 days")} data={a.month.map((d, i) => ({ label: i % 5 === 4 ? String(d.date.getDate()) : "", tip: short(d.date, { weekday: "long", day: "numeric", month: "short" }), minutes: d.minutes }))} />}
        {range === "year" && <Bars title={tr("Last 12 months")} data={a.year.map((d) => ({ label: short(d.month, { month: "narrow" }), tip: short(d.month, { month: "long", year: "numeric" }), minutes: d.minutes }))} />}
      </div>
      <figure className="study-chart heatmap">
        <figcaption>{tr("Study heatmap · last 12 months")}</figcaption>
        <div className="heatmap-scroll">
          <div className="heatmap-grid" role="img" aria-label={`Study heatmap: ${a.heatmap.filter((c) => c.minutes).length} study days in the last year`}>
            {a.heatmap.map((c, i) => (
              <i key={i} className={`heat-${level(c.minutes)}`} title={c.minutes === null ? undefined : `${short(c.date, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}: ${c.minutes ? hours(c.minutes) : "no study"}`} />
            ))}
          </div>
        </div>
        <div className="heatmap-key" aria-hidden="true">
          Less {[0, 1, 2, 3, 4].map((l) => <i key={l} className={`heat-${l}`} />)} More
        </div>
      </figure>
    </section>
  );
}
