import { useState } from "react";
import { rates, readMarks, setRate, type Rate } from "./progress";
import { tr } from "../i18n";
import { trf } from "../hospital/words";
import "./rate.css";

export const rateNames: Record<Rate, string> = { got: "I know it", half: "So-so", hard: "It's hard" };

/** The student's own rating of one lecture, with no questions. id is its mark key; pressing the chosen one again takes it off. */
export function RatePick({ id, title, changed }: { id: string; title: string; changed?: () => void }) {
  const [rate, setPicked] = useState(() => readMarks(localStorage)[id]?.rate);
  const pick = (r?: Rate) => { setRate(localStorage, id, r); setPicked(r); changed?.(); };
  return (
    <span className="rate-pick" role="group" aria-label={trf("How well do you know {t}?", { t: title })}>
      {rates.map(r => <button key={r} type="button" className={"rate-" + r} aria-pressed={rate === r} onClick={() => pick(rate === r ? undefined : r)}>{tr(rateNames[r])}</button>)}
    </span>
  );
}
