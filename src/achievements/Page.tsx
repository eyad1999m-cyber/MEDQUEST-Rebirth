import { useEffect, useState } from "react";
import { Trophy } from "lucide-react";
import { grant } from "../wallet";
import { claimStar, readRec, rows, sections, type Section } from "./engine";
import "../battle/achievements.css";

// All achievements by section, three claimable stars each; the hardest of a section also pays a title.
export default function AchievementsPage() {
  const [, tick] = useState(0), [note, setNote] = useState(""), [tab, setTab] = useState<Section>(sections[0]);
  useEffect(() => {
    const f = () => tick((n) => n + 1);
    for (const e of ["medquest:ach", "medquest:cards", "storage"]) window.addEventListener(e, f);
    return () => { for (const e of ["medquest:ach", "medquest:cards", "storage"]) window.removeEventListener(e, f); };
  }, []);
  const all = rows(localStorage), mine = all.filter((a) => a.section === tab), titles = readRec(localStorage).titles;
  function take(id: string) {
    const r = claimStar(localStorage, id);
    if (!r) return;
    grant(localStorage, r.reward);
    setNote(`+${r.reward.xp} XP · +${r.reward.coins} coins · +${r.reward.pills} pills${"boost" in r.reward ? " · Double XP for 30 minutes" : ""}${r.title ? ` · New title: ${r.title}` : ""}`);
  }
  return (
    <article className="battle-achievements">
      <h3 className="row"><Trophy /> All achievements · {all.reduce((n, a) => n + a.claimed, 0)} / {all.length * 3} stars</h3>
      {titles.length > 0 && <p className="boost-on">Titles: {titles.join(" · ")}</p>}
      {note && <p className="claim-note" role="status">{note}</p>}
      <div className="row" role="tablist">
        {sections.map((s) => <button key={s} role="tab" aria-selected={s === tab} className={s === tab ? "action" : "ghost"} onClick={() => setTab(s)}>{s}</button>)}
      </div>
      <div className="ach-grid">
        {mine.map((a) => {
          const next = a.tiers[a.stars];
          return (
            <div key={a.id} className={`ach${a.claimed === 3 ? " done" : ""}`}>
              <div className="ach-stars" aria-label={`${a.stars} of 3 stars`}>
                {a.tiers.map((t, i) => <span key={t} className={i < a.claimed ? "claimed" : i < a.stars ? "ready" : ""} title={`${t}`}>★</span>)}
              </div>
              <b>{a.name}</b>
              <small>{a.about}</small>
              {a.title && <small>Title: {a.title}</small>}
              {next ? (<><span className="beast-next"><i style={{ width: `${Math.min(100, (100 * a.progress) / next)}%` }} /></span><small>{a.progress} / {next}</small></>) : <small>All stars earned</small>}
              {a.stars > a.claimed && <button className="action" onClick={() => take(a.id)}>Claim star {a.claimed + 1}</button>}
            </div>
          );
        })}
      </div>
    </article>
  );
}
