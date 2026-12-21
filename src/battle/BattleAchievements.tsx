import { useState } from "react";
import { Swords } from "lucide-react";
import { useWallet, grant } from "../wallet";
import { monsters } from "./fight";
import { achievements, claim, minQuestions, readRecord, rewards } from "./achievements";
import "./achievements.css";
import { tr } from "../i18n";

// Monster Battle achievements with three claimable stars each (shown on the Achievements page).
export function BattleAchievements() {
  const [record, setRecord] = useState(() => readRecord(localStorage)), [note, setNote] = useState(""), wallet = useWallet();
  const boostLeft = Math.ceil((wallet.boostUntil - Date.now()) / 60000);
  function take(id: string) {
    const r = claim(localStorage, id, monsters);
    if (!r) return;
    grant(localStorage, r);
    setRecord(readRecord(localStorage));
    setNote(`+${r.xp} XP · +${r.coins} coins · +${r.pills} pills${"boost" in r ? " · Double XP for 30 minutes" : ""}`);
  }
  return (
    <article className="battle-achievements">
      <h3 className="row"><Swords /> {tr("Game achievements")}</h3>
      {boostLeft > 0 && <p className="boost-on">Double XP active · {boostLeft} min left</p>}
      {note && <p className="claim-note" role="status">{note}</p>}
      <div className="ach-grid">
        {achievements(record, monsters).map((a) => {
          const next = a.tiers[a.stars], waiting = a.stars > a.claimed;
          return (
            <div key={a.id} className={`ach${a.stars === 3 ? " done" : ""}`}>
              <div className="ach-stars" aria-label={`${a.stars} of 3 stars`}>
                {a.tiers.map((t, i) => <span key={t} className={i < a.claimed ? "claimed" : i < a.stars ? "ready" : ""} title={`${t}`}>★</span>)}
              </div>
              <b>{a.name}</b>
              <small>{a.about}</small>
              {next ? (
                <>
                  <span className="beast-next"><i style={{ width: `${(100 * a.progress) / next}%` }} /></span>
                  <small>{a.progress} / {next}</small>
                </>
              ) : <small>{tr("All stars earned")}</small>}
              {waiting
                ? <button className="action" onClick={() => take(a.id)}>Claim ★{a.claimed + 1} · {rewards[a.claimed].xp} XP</button>
                : <small className="ach-reward">{a.claimed < 3 ? `Next star: ${rewards[a.claimed].xp} XP · ${rewards[a.claimed].coins} coins · ${rewards[a.claimed].pills} pills${a.claimed === 2 ? " · Double XP" : ""}` : "Claimed"}</small>}
            </div>
          );
        })}
      </div>
      <p className="avatar-note">Battle wins count from {minQuestions} questions up. Counted on this device.</p>
    </article>
  );
}
