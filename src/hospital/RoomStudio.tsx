import { useState, type ReactNode } from "react";
import { Check, ChevronRight, Coins, Lock, Star, X } from "lucide-react";
import { readSamples } from "../focus/samples";
import { tr } from "../i18n";
import { AudioBus } from "../rush/audio";
import { useBalance } from "../ui";
import { nameOf, readLevels } from "./departments";
import { pickLook, readRoom, readSpots, ROOM_PARTS, roomPrice, shownRoom, SPOTS, upgradeRoom, upgradeSpot, type RoomPart } from "./room";
import { pickSky, readSky, SKIES } from "./sky";
import type { useUpgrade } from "./Upgrade";
import { trf } from "./words";

const sound = new AudioBus();
const sessions = () => readSamples(localStorage);
const wallArt = (part: string, n: number) => <img decoding="async" className={"hs-pic-wall " + part} src={`/hospital/room/${part}_${n}.webp`} alt="" loading="lazy" />;
const thingArt = (id: string, n: number) => <img decoding="async" src={`/hospital/devices/${id}-${n}.webp`} alt="" loading="lazy" />;
const skyArt = (id: string) => <span className={"hs-pic-sky " + id}><img decoding="async" src={`/hospital/outside${id === "night" ? "-night" : ""}.webp`} alt="" loading="lazy" /><i className="hs-sky" /></span>;

/** Pick a thing, then buy its next level or change to any level already owned. The room beside it shows the result. */
export default function RoomStudio({ charging, start, changed, skies, close }: Pick<ReturnType<typeof useUpgrade>, "charging" | "start"> & {
  /** Something was bought or swapped: draw the room again and save it on the account. */
  changed: () => void;
  /** Also offer the street atmospheres. */
  skies?: boolean; close?: () => void;
}) {
  const [open, setOpen] = useState("left"), coins = useBalance();
  const room = readRoom(localStorage), spots = readSpots(localStorage), look = shownRoom(localStorage), sky = readSky(localStorage), depts = readLevels(localStorage);
  const parts = Object.keys(ROOM_PARTS) as RoomPart[], spot = SPOTS.find(s => s.id === open), part = parts.find(p => p === open);
  const tabs: [string, string, ReactNode][] = [
    ...parts.map((p): [string, string, ReactNode] => [p, tr(ROOM_PARTS[p]), wallArt(p, look.room[p])]),
    ...SPOTS.map((s): [string, string, ReactNode] => [s.id, tr(s.name), thingArt(s.id, look.spots[s.id] || 1)]),
    ...(skies ? [["sky", tr("Atmosphere"), skyArt(sky.on)] as [string, string, ReactNode]] : []),
  ];
  const price = (n: number, buy: () => void) => (
    <button type="button" className="hs-buy" disabled={!!charging || coins < n} onClick={buy} title={coins < n ? trf("{n} more coins", { n: (n - coins).toLocaleString("en-US") }) : undefined}>
      {coins < n ? <Lock /> : <Coins />} {n.toLocaleString("en-US")}
    </button>
  );
  const use = (pick: () => void) => <button type="button" className="hs-use" onClick={() => { pick(); changed(); }}>{tr("Use it")}</button>;
  const card = (key: string, name: string, art: ReactNode, state: "on" | "mine" | "next" | "locked", stars: [number, number] | null, action: ReactNode) => (
    <li key={key} className={"hs-option " + state}>
      <div className="hs-pic">{art}{state === "on" && <em><Check /> {tr("In use")}</em>}</div>
      <div className="hs-option-text">
        <b>{name}</b>
        {stars && <span className="hs-stars" role="img" aria-label={trf("Level {n} of {of}", { n: stars[0], of: stars[1] })}>{Array.from({ length: stars[1] }, (_, i) => <Star key={i} className={i < stars[0] ? "lit" : ""} />)}</span>}
      </div>
      {action}
    </li>
  );
  const level = (id: string, n: number, of: number, name: string, art: ReactNode, cost: number, needs: string | null, buy: () => unknown) => {
    const owned = part ? room[part] : spots[id], on = (part ? look.room[part] : look.spots[id]) === n;
    if (on) return card(id + n, name, art, "on", [n, of], part ? null : <button type="button" className="hs-use quiet" onClick={() => { pickLook(localStorage, id, 0); changed(); }}>{tr("Put away")}</button>);
    if (n <= owned) return card(id + n, name, art, "mine", [n, of], use(() => pickLook(localStorage, id, n)));
    if (n > owned + 1) return card(id + n, name, art, "locked", [n, of], <span className="hs-needs"><Lock /> {trf("After level {n}", { n: n - 1 })}</span>);
    if (needs) return card(id + n, name, art, "locked", [n, of], <span className="hs-needs"><Lock /> {trf("Needs {what}", { what: needs })}</span>);
    return card(id + n, name, art, "next", [n, of], price(cost, () => { if (buy()) start(id, trf("{name} is here!", { name }), n, of, changed); }));
  };
  return (
    <section className="hs-studio" aria-label={tr("Change the room")}>
      <div className="hs-head">
        <div><h3>{tr("Change the room")}</h3><p>{tr("What you buy stays yours. Change it whenever you like.")}</p></div>
        <span className="hs-studio-coins"><Coins /> {coins.toLocaleString("en-US")}</span>
        {close && <button type="button" className="hs-round" aria-label={tr("Close")} onClick={close}><X /></button>}
      </div>
      <div className="hs-kinds" role="group" aria-label={tr("What to change")}>
        {tabs.map(([id, name, art]) => <button key={id} type="button" aria-pressed={open === id} onClick={() => setOpen(id)}><span className="hs-pic">{art}</span>{name}</button>)}
      </div>
      <ul className="hs-options" key={open}>
        {part && [1, 2, 3].map(n => level(part, n, 3, trf("{name} · level {n}", { name: tr(ROOM_PARTS[part]), n }), wallArt(part, n), roomPrice(n), null, () => upgradeRoom(localStorage, sessions(), part)))}
        {spot && spot.levels.map((l, i) => level(spot.id, i + 1, spot.levels.length, tr(l.name), thingArt(spot.id, i + 1), l.price,
          depts[l.dept] < l.deptLevel ? trf("{dept} level {n}", { dept: tr(nameOf(l.dept)), n: l.deptLevel }) : null, () => upgradeSpot(localStorage, sessions(), spot.id)))}
        {open === "sky" && SKIES.map(s => {
          const mine = sky.owned.includes(s.id), choose = () => pickSky(localStorage, sessions(), s.id);
          return card(s.id, tr(s.name), skyArt(s.id), sky.on === s.id ? "on" : mine ? "mine" : "next", null, sky.on === s.id ? null : mine ? use(choose)
            : price(s.price, () => { if (choose()) { sound.unlock(); sound.play("coin"); changed(); } }));
        })}
      </ul>
    </section>
  );
}
/** The gold button that opens the studio. */
export const StudioButton = ({ onClick }: { onClick: () => void }) => (
  <button type="button" className="hs-studio-open" onClick={onClick}><Star /> <span>{tr("Change the room")}<small>{tr("Walls, floor and equipment")}</small></span><ChevronRight /></button>
);
