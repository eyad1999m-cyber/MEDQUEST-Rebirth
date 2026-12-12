import { useState } from "react";
import { spend } from "../economy/wallet";
import { departments, MAX_LEVEL, nameOf, nextLevel, readLevels, writeLevels, type DepartmentId } from "./departments";

// Department art: built in Figma from the patient-room walls and floor (frame "MEDQUEST / المستشفى / الأقسام").
const tileArt = (id: DepartmentId) => `/hospital/dept/${id}.webp`;

export default function HospitalMap({ coins, sessions, openRoom }: { coins: number; sessions: () => { minutes: number }[]; openRoom: () => void }) {
  const [levels, setLevels] = useState(() => readLevels(localStorage));
  const build = (id: DepartmentId) => {
    const next = nextLevel(levels, id);
    if (!next || next.missing.length || !spend(localStorage, sessions(), next.cost)) return;
    const updated = { ...levels, [id]: next.level };
    writeLevels(localStorage, updated); setLevels(updated);
  };
  return (
    <section className="hs-map" aria-label="Hospital departments">
      <p className="hs-map-intro">Open departments and upgrade them with coins from your focus sessions. You have <b>✦ {coins.toLocaleString("en-US")}</b>.</p>
      <ul className="hs-depts">
        {departments.map(d => {
          const level = levels[d.id], next = nextLevel(levels, d.id), locked = level === 0;
          const blocked = !!next?.missing.length, poor = !!next && coins < next.cost;
          return (
            <li key={d.id} className={`hs-dept lvl-${level}` + (locked ? " locked" : "")}>
              <div className="hs-dept-art"><img src={tileArt(d.id)} alt="" /></div>
              <h4>{d.name}</h4>
              <p className="hs-pips" aria-label={`Level ${level} of ${MAX_LEVEL}`}>
                {Array.from({ length: MAX_LEVEL }, (_, i) => <i key={i} className={i < level ? "on" : ""} />)}
                <small>{locked ? "Locked" : `Level ${level}`}</small>
              </p>
              <p>{d.blurb}</p>
              {next ? (
                <>
                  <button type="button" disabled={blocked || poor} onClick={() => build(d.id)}>
                    {locked ? "Open" : `Upgrade to ${next.level}`} · ✦ {next.cost.toLocaleString("en-US")}
                  </button>
                  {blocked && <small className="hs-needs">Needs {next.missing.map(([id, n]) => `${nameOf(id)} level ${n}`).join(" and ")}</small>}
                </>
              ) : <small className="hs-needs">Top level</small>}
              {d.id === "room" && <button type="button" className="hs-visit" onClick={openRoom}>Visit your patient</button>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
