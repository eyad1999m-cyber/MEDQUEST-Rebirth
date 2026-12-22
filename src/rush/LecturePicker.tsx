// The game setup "Lectures" picker: one collapsible row per subject with a select-all box.
import { useEffect, useReducer, useRef } from "react";
import { Library } from "lucide-react";
import { subjects } from "./questions";
import "./lecturePicker.css";
import { tr } from "../i18n";
import { trf } from "../hospital/words";
import { QBANK_EVENT } from "../qbook/bank";
import { href, LIBRARY_SHELF } from "../navigation";

export const allLectures = () => Object.values(subjects).flat();
/** Whether any uploaded book has questions to play with; updates when the Library finishes reading one. */
export function useHasQuestions() {
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  useEffect(() => { window.addEventListener(QBANK_EVENT, refresh); return () => window.removeEventListener(QBANK_EVENT, refresh); }, []);
  return allLectures().length > 0;
}
/** Shown by every game until the student uploads a question book. */
export function NoQuestions() {
  return (
    <section className="no-questions" aria-labelledby="no-questions-title">
      <Library aria-hidden="true" />
      <h3 id="no-questions-title">{tr("Upload a question book to play")}</h3>
      <p>{tr("The games ask you questions from your own books. Add a question book in the Library and its lectures show up here.")}</p>
      <small>{tr("Already added one? The games need questions with four choices or more and an answer key.")}</small>
      <a className="action" href={href("Library")} onClick={() => sessionStorage.setItem(LIBRARY_SHELF, "questions")}>{tr("Go to the Library")}</a>
    </section>
  );
}

const titled = (t: string) => (t === t.toUpperCase() ? t.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase()) : t);

/** count: questions available per lecture (Revenge Mode); a lecture with 0 can't be picked. */
export function LecturePicker({ picked, pick, count }: { picked: string[]; pick: (l: string[]) => void; count?: (l: string) => number }) {
  return (
    <fieldset className="setup-lectures lp">
      <legend>{tr("Lectures")} <small>{picked.length} {tr("picked")}</small></legend>
      {Object.entries(subjects).map(([subject, all]) => {
        const ls = count ? all.filter(count) : all, on = ls.filter((l) => picked.includes(l));
        if (!ls.length) return null;
        return (
          <details key={subject} className="lp-subject">
            <summary>
              <AllBox state={on.length === ls.length ? "all" : on.length ? "some" : "none"} label={trf("All of {name}", { name: subject })}
                onChange={(v) => pick(v ? [...new Set([...picked, ...ls])] : picked.filter((l) => !ls.includes(l)))} />
              <b>{titled(subject)}</b>
              <small>{on.length}/{ls.length}</small>
            </summary>
            <div className="lp-list">
              {ls.map((l) => (
                <label key={l} className={on.includes(l) ? "on" : ""}>
                  <input type="checkbox" checked={on.includes(l)} onChange={() => pick(on.includes(l) ? picked.filter((x) => x !== l) : [...picked, l])} />
                  <span>{titled(l)}</span>
                  {count && <small>{count(l)}</small>}
                </label>
              ))}
            </div>
          </details>
        );
      })}
    </fieldset>
  );
}

function AllBox({ state, label, onChange }: { state: "all" | "some" | "none"; label: string; onChange: (v: boolean) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (ref.current) ref.current.indeterminate = state === "some"; }, [state]);
  // Inside <summary>, a click would also open/close the row: keep it to the box.
  return <input ref={ref} type="checkbox" aria-label={label} checked={state === "all"} onClick={(e) => e.stopPropagation()} onChange={(e) => onChange(e.target.checked)} />;
}
