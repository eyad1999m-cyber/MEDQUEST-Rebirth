import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowLeft, ArrowRight, Maximize2 } from "lucide-react";
import { addTestCoins, COINS_PER_MINUTE, spend } from "../economy/wallet";
import { readWard } from "./care";
import { departments, MAX_LEVEL, nameOf, nextLevel, readLevels, writeLevels, type DepartmentId } from "./departments";
import { person, portrait } from "./people";
import { readRoom, readSpots } from "./room";
import RoomArt from "./RoomArt";
import { growth } from "./share";
import { readSky } from "./sky";
import { Burst, useUpgrade } from "./Upgrade";
import { useLeave, useZoom } from "./useZoom";
import { tr } from "../i18n";
import { trf } from "./words";

// The 3 × 3 building seen from its front corner, back rows first so nearer rooms cover the ones behind.
const PLAN: DepartmentId[][] = [["icu", "ot", "lab"], ["er", "room", "ultrasound"], ["garage", "pharmacy", "reception"]];
const CELLS = PLAN.flatMap((row, r) => row.map((id, c) => ({ id, x: c - r + 2, y: c + r }))).sort((a, b) => a.y - b.y);
export const tileArt = (id: DepartmentId, level: number) => `/hospital/dept/${id}-${Math.max(1, level)}.webp`;
/** The rooms from left to right on the screen, for the side arrows. */
const TOUR = [...CELLS].sort((a, b) => a.x - b.x || a.y - b.y).map(c => c.id);

export default function HospitalMap({ visiting, door, goOutside: showOutside, coins = 0, sessions, openRoom }: {
  /** A friend's saved hospital to look at; without it this is the student's own. */
  visiting?: Storage;
  door?: DepartmentId; goOutside: () => void; coins?: number; sessions?: () => { minutes: number }[]; openRoom?: () => void;
}) {
  const storage = visiting ?? localStorage;
  const [levels, setLevels] = useState(() => readLevels(storage));
  const [picked, setPicked] = useState<DepartmentId>(door ?? "room"), [close, setClose] = useState(false);
  const [leaving, leave] = useLeave(450), goOutside = () => leave(showOutside);
  const view = useZoom({ onOut: () => (close ? setClose(false) : goOutside()), onIn: close ? undefined : () => setClose(true) });
  const { charging, built, start } = useUpgrade(), from = useRef(0), stage = useRef<HTMLDivElement>(null), swipe = useRef(0);
  useEffect(() => {
    if (visiting) return;
    const refresh = () => setLevels(readLevels(localStorage)); // the account may bring upgrades made on another device
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, [visiting]);
  const look = (id: DepartmentId) => { setPicked(id); setClose(true); };
  const step = (by: number) => look(TOUR[(TOUR.indexOf(picked) + by + TOUR.length) % TOUR.length]);
  const build = (id: DepartmentId) => {
    const now = readLevels(localStorage), next = nextLevel(now, id);
    if (charging || visiting || !sessions || !next || next.missing.length || !spend(localStorage, sessions(), next.cost)) return;
    const updated = { ...now, [id]: next.level };
    writeLevels(localStorage, updated); from.current = now[id];
    look(id); stage.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    start(id, trf(now[id] ? "{name} upgraded!" : "{name} is open!", { name: tr(nameOf(id)) }), next.level, MAX_LEVEL, () => setLevels(updated));
  };
  const patient = person(readWard(storage) ?? { patient: 0 });
  const d = departments.find(x => x.id === picked)!, level = levels[d.id];
  const next = d.id !== "room" && !visiting ? nextLevel(levels, d.id) : null, blocked = !!next?.missing.length;
  const whole = growth(storage, levels);
  const short = next ? next.cost - coins : 0, sky = readSky(storage).on, spot = CELLS.find(c => c.id === picked)!;
  return (
    <section className="hs-map" aria-label={tr("Hospital departments")} ref={view}>
      <p className="hs-map-intro">
        <button type="button" className="hs-go-out" onClick={goOutside}>{tr("← Outside")}</button>{visiting ? tr("Tap a room to look inside.") : trf("Tap a room to go in, then open or upgrade it with coins from your focus sessions. You have ✦ {n}.", { n: coins.toLocaleString("en-US") })}
        {import.meta.env.DEV && !visiting && <button type="button" className="hs-test-coins" onClick={() => addTestCoins(localStorage, 5000)}>+5,000 test coins (dev only)</button>}
      </p>
      <div className={`hs-stage ${sky}` + (close ? " close" : "") + (leaving ? " leaving" : "")} ref={stage}
        onKeyDown={e => { const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (close && by) { e.preventDefault(); step(by); } else if (close && e.key === "Escape") setClose(false); }}
        onTouchStart={e => { swipe.current = e.touches.length === 1 ? e.touches[0].clientX : NaN; }}
        onTouchEnd={e => { const dx = e.changedTouches[0].clientX - swipe.current; if (close && Math.abs(dx) > 60) step(dx < 0 ? 1 : -1); }}>
      <ul className={"hs-plan" + (door ? " entered" : "")} style={close ? { "--cx": `${50 - (spot.x + 1) / 6 * 100}%`, "--cy": `${50 - (spot.y * 1188 + 822) / 63.96}%` } as CSSProperties : undefined}>
        <li className="hs-garden" aria-hidden="true"><img src={`/hospital/garden${sky === "night" ? "-night" : ""}.webp`} alt="" /><i className="hs-sky" /></li>
        {CELLS.map(({ id, x, y }) => {
          const locked = levels[id] === 0, fresh = built?.id === id ? built : null;
          const name = tr(nameOf(id)), state = id === "room" ? tr(visiting ? "Patient" : "Your patient") : locked ? tr("Locked") : trf("Level {n}", { n: levels[id] });
          return (
            <li key={id} className={"hs-tile" + (locked ? " locked" : "") + (picked === id ? " picked" : "")} style={{ "--x": x, "--y": y } as CSSProperties}>
              <div className={"hs-tile-art" + (fresh ? " built" : "") + (charging === id ? " charging" : "")} key={fresh?.at}>
                {id === "room"
                  ? <div className="hs-scene"><RoomArt room={readRoom(storage)} spots={readSpots(storage)}>{portrait(patient, "asleep").map(src => <img key={src} className="hs-patient" src={src} alt="" />)}</RoomArt></div>
                  : <img src={tileArt(id, levels[id])} alt="" />}
                {fresh && <><img className={"hs-old" + (from.current === 0 ? " was-locked" : "")} src={tileArt(id, from.current)} alt="" /><i className="hs-shine" /></>}
              </div>
              <button type="button" aria-pressed={picked === id} aria-label={`${name}, ${state}`} onClick={() => look(id)} />
              <p className="hs-plate" aria-hidden="true"><b>{name}</b><small>{state}</small></p>
            </li>
          );
        })}
      </ul>
      {close && <div className="hs-move">
        <button type="button" onClick={() => setClose(false)}><Maximize2 /> {tr("All rooms")}</button>
        <button type="button" aria-label={tr("Room to the left")} onClick={() => step(-1)}><ArrowLeft /></button>
        <button type="button" aria-label={tr("Room to the right")} onClick={() => step(1)}><ArrowRight /></button>
      </div>}
      {built && <Burst key={built.at} {...built} />}
      </div>
      <aside className="hs-dept" aria-live="polite">
        <h4>{tr(d.name)}</h4>
          {d.id !== "room" && <p className="hs-pips" aria-label={trf("Level {n} of {of}", { n: level, of: MAX_LEVEL })}>
            {Array.from({ length: MAX_LEVEL }, (_, i) => <i key={i} className={i < level ? "on" : ""} />)}
            <small>{level ? trf("Level {n}", { n: level }) : tr("Locked")}</small>
          </p>}
          <p>{tr(d.blurb)}{d.id === "room" && !visiting && ` ${tr("Its walls, floor and equipment are upgraded inside the room.")}`}</p>
          {visiting ? null : d.id === "room" ? <button type="button" className="hs-visit" onClick={openRoom}>{tr("Visit your patient")}</button>
            : next ? <>
              <button type="button" disabled={blocked || short > 0 || !!charging} onClick={() => build(d.id)}>
                {level ? trf("Upgrade to {n}", { n: next.level }) : tr("Open")} · ✦ {next.cost.toLocaleString("en-US")}
              </button>
              {!blocked && short > 0 && <div className="hs-goal">
                <progress value={coins} max={next.cost} aria-label={tr("Coins saved for this upgrade")} />
                <small>{trf("{n} coins to go: {min} focus minutes", { n: short.toLocaleString("en-US"), min: Math.ceil(short / COINS_PER_MINUTE).toLocaleString("en-US") })}</small>
              </div>}
              {blocked && <small className="hs-needs">{trf("Needs {what}", { what: next.missing.map(([id, n]) => trf("{dept} level {n}", { dept: tr(nameOf(id)), n })).join(tr(" and ")) })}</small>}
            </> : <small className="hs-top">{tr("★ Top level reached")}</small>}
          {!visiting && <div className="hs-goal hs-whole"><progress value={whole.percent} max={100} aria-label={tr("Hospital built")} /><small>{trf("Your hospital: {n}% built", { n: whole.percent })}</small></div>}
      </aside>
    </section>
  );
}
