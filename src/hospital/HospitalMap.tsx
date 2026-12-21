import { useState } from "react";
import { addTestCoins, spend } from "../economy/wallet";
import { AudioBus } from "../rush/audio";
import { departments, MAX_LEVEL, nameOf, nextLevel, readLevels, writeLevels, type DepartmentId } from "./departments";
import { tr } from "../i18n";

// Department art per level: the owner's level 1-3 walls, floors and beds from Figma, with each
// department's own furniture; every upgrade adds equipment (locked departments show level 1 greyed).
// The owner's painted rooms also have an empty level 0, shown (greyed) while locked.
const PAINTED = new Set<DepartmentId>(["reception", "lab", "pharmacy"]);
const tileArt = (id: DepartmentId, level: number) => `/hospital/dept/${id}-${PAINTED.has(id) ? level : Math.max(1, level)}.webp`;
const sound = new AudioBus();
const SPARKS = 8;

export default function HospitalMap({ coins, sessions, openRoom }: { coins: number; sessions: () => { minutes: number }[]; openRoom: () => void }) {
  const [levels, setLevels] = useState(() => readLevels(localStorage));
  // The department just opened or upgraded, so its tile can play the build animation once.
  const [built, setBuilt] = useState<{ id: DepartmentId; from: number; key: number } | null>(null);
  const build = (id: DepartmentId) => {
    const next = nextLevel(levels, id);
    if (!next || next.missing.length || !spend(localStorage, sessions(), next.cost)) return;
    const updated = { ...levels, [id]: next.level };
    writeLevels(localStorage, updated); setLevels(updated);
    setBuilt({ id, from: levels[id], key: Date.now() });
    sound.unlock(); sound.play("coin"); setTimeout(() => sound.play(next.level === 1 ? "correct" : "victory"), 220);
  };
  return (
    <section className="hs-map" aria-label={tr("Hospital departments")}>
      <p className="hs-map-intro">{tr("Open departments and upgrade them with coins from your focus sessions. You have")} <b>✦ {coins.toLocaleString("en-US")}</b>.
        {import.meta.env.DEV && <button type="button" className="hs-test-coins" onClick={() => addTestCoins(localStorage, 5000)}>+5,000 test coins (dev only)</button>}
      </p>
      <ul className="hs-depts">
        {departments.map(d => {
          const level = levels[d.id], next = nextLevel(levels, d.id), locked = level === 0;
          const blocked = !!next?.missing.length, poor = !!next && coins < next.cost;
          const fresh = built?.id === d.id ? built : null;
          return (
            <li key={d.id} className={`hs-dept lvl-${level}` + (locked ? " locked" : "")}>
              <div className={"hs-dept-art" + (fresh ? " built" : "")} key={fresh?.key}>
                <img src={tileArt(d.id, level)} alt={`${d.name}, ${locked ? tr("locked") : `level ${level}`}`} />
                {fresh && <>
                  <img className={"hs-old" + (fresh.from === 0 ? " was-locked" : "")} src={tileArt(d.id, fresh.from)} alt="" />
                  <i className="hs-shine" />
                  {Array.from({ length: SPARKS }, (_, i) => <i key={i} className="hs-spark" style={{ ["--a" as string]: `${i * 360 / SPARKS}deg` }} />)}
                  <b className="hs-burst">{fresh.from === 0 ? "Opened!" : `Level ${level}!`}</b>
                </>}
              </div>
              <h4>{d.name}</h4>
              <p className="hs-pips" aria-label={`Level ${level} of ${MAX_LEVEL}`}>
                {Array.from({ length: MAX_LEVEL }, (_, i) => <i key={i} className={i < level ? "on" : ""} />)}
                <small>{locked ? "Locked" : `Level ${level}`}</small>
              </p>
              <p>{d.blurb}</p>
              {next ? (
                <>
                  <button type="button" disabled={blocked || poor} onClick={() => build(d.id)}>
                    {locked ? tr("Open") : `Upgrade to ${next.level}`} · ✦ {next.cost.toLocaleString("en-US")}
                  </button>
                  {blocked && <small className="hs-needs">Needs {next.missing.map(([id, n]) => `${nameOf(id)} level ${n}`).join(" and ")}</small>}
                </>
              ) : <small className="hs-needs">{tr("Top level")}</small>}
              {d.id === "room" && <button type="button" className="hs-visit" onClick={openRoom}>{tr("Visit your patient")}</button>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
