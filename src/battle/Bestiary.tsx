import { Lock } from "lucide-react";
import { medal, medals, monsters, nextMedal, readDefeats } from "./fight";
import "./bestiary.css";
import { tr } from "../i18n";

// Profile section: every monster, its wins on this device and the medal earned.
export function Bestiary() {
  const wins = readDefeats(localStorage);
  return (
    <section className="bestiary" aria-labelledby="bestiary-title">
      <h2 id="bestiary-title">{tr("Bestiary")}</h2>
      <div className="bestiary-grid">
        {monsters.map((m) => {
          const n = wins[m.id] ?? 0, got = medal(n), next = nextMedal(n);
          return (
            <div key={m.id} className={`beast ${got?.toLowerCase() ?? "unmet"}`}>
              <div className="beast-art" style={m.art ? { backgroundImage: `url(./battle/${m.id}-idle.webp)` } : undefined} role="img" aria-label={n ? m.name : "Undefeated monster"}>{!m.art && <Lock />}</div>
              <b>{n ? m.name : "???"}</b>
              <small>{m.rank} · {n} {n === 1 ? "win" : "wins"}</small>
              <span className="beast-medal">{got ? `${got} medal` : "No medal yet"}</span>
              {next && (
                <span className="beast-next" role="meter" aria-label={`Progress to ${next[0]}`} aria-valuemin={0} aria-valuemax={next[1]} aria-valuenow={n}>
                  <i style={{ width: `${(100 * n) / next[1]}%` }} />
                </span>
              )}
              <small>{next ? `${next[1] - n} more for ${next[0]}` : tr("All medals earned")}</small>
            </div>
          );
        })}
      </div>
      <p className="avatar-note">Medals: {medals.map(([name, n]) => `${name} ${n}`).join(" · ")} wins. Counted on this device.</p>
    </section>
  );
}
