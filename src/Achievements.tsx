import { useEffect, useState } from "react";
import { Trophy } from "lucide-react";
import { milestones, readSamples } from "./focus/samples";
import { tr } from "./i18n";

const stored = () => {
  try { return readSamples(localStorage).length; } catch { return 0; }
};

export default function Achievements() {
  const [count, setCount] = useState(stored);
  useEffect(() => {
    const refresh = () => setCount(stored());
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, []);
  return (
    <article className="achievements">
      <h3 className="row"><Trophy /> {tr("Laboratory achievements")}</h3>
      <section>
        <ul>
          {milestones.map(n => (
            <li key={n} className={count >= n ? "earned" : ""}>
              <span aria-hidden="true">{count >= n ? "✓" : "◇"}</span> {n} {n === 1 ? "sample" : "samples"}
              <small>{Math.min(count, n)} / {n}</small>
            </li>
          ))}
        </ul>
      </section>
    </article>
  );
}
