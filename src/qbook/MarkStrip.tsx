import type { ReactNode } from "react";
import { tr } from "../i18n";
import { trf } from "../hospital/words";
import type { Mark } from "./parse";
import "./mark.css";

export const markName = (m: Mark) => (m.level === "red" ? "High yield" : "Repeated");

/** The coloured strip on top of a question that came in past exams; nothing for other questions.
 *  Games show the star and the name. Practice passes `detail`, which adds the chance and count the book prints. */
export default function MarkStrip({ mark, detail, end }: { mark?: Mark; detail?: boolean; end?: ReactNode }) {
  if (!mark) return null;
  const { level, percent, times } = mark;
  return (
    <div className={"mark-strip " + level}>
      {detail && percent !== undefined ? (
        <svg className="mark-ring" viewBox="0 0 56 56" role="img" aria-label={trf("Estimated chance {n}%", { n: percent })}>
          <circle cx="28" cy="28" r="24" />
          <circle cx="28" cy="28" r="24" pathLength="100" strokeDasharray={`${percent} 100`} transform="rotate(-90 28 28)" className="value" />
          <text x="28" y="33" textAnchor="middle">{percent}%</text>
        </svg>
      ) : (
        <span className="mark-star" aria-hidden="true"><svg viewBox="0 0 20 20"><path d="M10 1 12.4 7.6 19 10 12.4 12.4 10 19 7.6 12.4 1 10 7.6 7.6Z" /></svg></span>
      )}
      <span className="mark-name"><b>{tr(markName(mark))}</b>{detail && !!times && <small>{times === 1 ? tr("Seen once") : trf("Seen {n} times", { n: times })}</small>}</span>
      {end && <span className="mark-end">{end}</span>}
    </div>
  );
}
