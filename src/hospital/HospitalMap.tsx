import { useState, type CSSProperties } from "react";
import { addTestCoins, spend } from "../economy/wallet";
import { AudioBus } from "../rush/audio";
import { patients, readWard } from "./care";
import { departments, MAX_LEVEL, nameOf, nextLevel, readLevels, writeLevels, type DepartmentId } from "./departments";
import { readRoom, readSpots } from "./room";
import RoomArt from "./RoomArt";
import { useZoom } from "./useZoom";

// The 3 × 3 building seen from its front corner, back rows first so nearer rooms cover the ones behind.
const PLAN: DepartmentId[][] = [["icu", "ot", "lab"], ["er", "room", "ultrasound"], ["garage", "pharmacy", "reception"]];
const CELLS = PLAN.flatMap((row, r) => row.map((id, c) => ({ id, x: c - r + 2, y: c + r }))).sort((a, b) => a.y - b.y);
const tileArt = (id: DepartmentId, level: number) => `/hospital/dept/${id}-${Math.max(1, level)}.webp`;
const sound = new AudioBus();
const SPARKS = 8;

export default function HospitalMap({ visiting, door, goOutside, coins = 0, sessions, openRoom }: {
  /** A friend's saved hospital to look at; without it this is the student's own. */
  visiting?: Storage;
  door?: DepartmentId; goOutside: () => void; coins?: number; sessions?: () => { minutes: number }[]; openRoom?: () => void;
}) {
  const storage = visiting ?? localStorage;
  const [levels, setLevels] = useState(() => readLevels(storage));
  const [picked, setPicked] = useState<DepartmentId>(door ?? "room"), view = useZoom({ onOut: goOutside });
  // The department just opened or upgraded, so its room can play the build animation once.
  const [built, setBuilt] = useState<{ id: DepartmentId; from: number; key: number } | null>(null);
  const build = (id: DepartmentId) => {
    const next = nextLevel(levels, id);
    if (visiting || !sessions || !next || next.missing.length || !spend(localStorage, sessions(), next.cost)) return;
    const updated = { ...levels, [id]: next.level };
    writeLevels(localStorage, updated); setLevels(updated);
    setBuilt({ id, from: levels[id], key: Date.now() });
    sound.unlock(); sound.play("coin"); setTimeout(() => sound.play(next.level === 1 ? "correct" : "victory"), 220);
  };
  const { sex } = patients[(readWard(storage)?.patient ?? 0) % patients.length];
  const d = departments.find(x => x.id === picked)!, level = levels[d.id];
  const next = d.id !== "room" && !visiting ? nextLevel(levels, d.id) : null, blocked = !!next?.missing.length;
  return (
    <section className="hs-map" aria-label="Hospital departments" ref={view}>
      <p className="hs-map-intro">
        <button type="button" className="hs-go-out" onClick={goOutside}>← Outside</button>{visiting ? "Tap a room to see how far it is upgraded." : <>Tap a room to open or upgrade it with coins from your focus sessions. You have <b>✦ {coins.toLocaleString("en-US")}</b>.</>}
        {import.meta.env.DEV && !visiting && <button type="button" className="hs-test-coins" onClick={() => addTestCoins(localStorage, 5000)}>+5,000 test coins (dev only)</button>}
      </p>
      <ul className={"hs-plan" + (door ? " entered" : "")}>
        {CELLS.map(({ id, x, y }) => {
          const locked = levels[id] === 0, fresh = built?.id === id ? built : null;
          const name = nameOf(id), state = id === "room" ? (visiting ? "Patient" : "Your patient") : locked ? "Locked" : `Level ${levels[id]}`;
          return (
            <li key={id} className={"hs-tile" + (locked ? " locked" : "") + (picked === id ? " picked" : "")} style={{ "--x": x, "--y": y } as CSSProperties}>
              <div className={"hs-tile-art" + (fresh ? " built" : "")} key={fresh?.key}>
                {id === "room"
                  ? <div className="hs-scene"><RoomArt room={readRoom(storage)} spots={readSpots(storage)}><img className="hs-patient" src={`/hospital/${sex}_asleep.webp`} alt="" /></RoomArt></div>
                  : <img src={tileArt(id, levels[id])} alt="" />}
                {fresh && <>
                  <img className={"hs-old" + (fresh.from === 0 ? " was-locked" : "")} src={tileArt(id, fresh.from)} alt="" />
                  <i className="hs-shine" />
                  {Array.from({ length: SPARKS }, (_, i) => <i key={i} className="hs-spark" style={{ "--a": `${i * 360 / SPARKS}deg` } as CSSProperties} />)}
                  <b className="hs-burst">{fresh.from === 0 ? "Opened!" : `Level ${levels[fresh.id]}!`}</b>
                </>}
              </div>
              <button type="button" aria-pressed={picked === id} aria-label={`${name}, ${state}`} onClick={() => setPicked(id)} />
              <p className="hs-plate" aria-hidden="true"><b>{name}</b><small>{state}</small></p>
            </li>
          );
        })}
      </ul>
      <aside className="hs-dept" aria-live="polite">
        <h4>{d.name}</h4>
          {d.id !== "room" && <p className="hs-pips" aria-label={`Level ${level} of ${MAX_LEVEL}`}>
            {Array.from({ length: MAX_LEVEL }, (_, i) => <i key={i} className={i < level ? "on" : ""} />)}
            <small>{level ? `Level ${level}` : "Locked"}</small>
          </p>}
          <p>{d.blurb}{d.id === "room" && !visiting && " Its walls, floor and equipment are upgraded inside the room."}</p>
          {visiting ? null : d.id === "room" ? <button type="button" className="hs-visit" onClick={openRoom}>Visit your patient</button>
            : next ? <>
              <button type="button" disabled={blocked || coins < next.cost} onClick={() => build(d.id)}>
                {level ? `Upgrade to ${next.level}` : "Open"} · ✦ {next.cost.toLocaleString("en-US")}
              </button>
              {blocked && <small className="hs-needs">Needs {next.missing.map(([id, n]) => `${nameOf(id)} level ${n}`).join(" and ")}</small>}
            </> : <small className="hs-needs">Top level</small>}
      </aside>
    </section>
  );
}
