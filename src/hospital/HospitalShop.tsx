import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, Coins, Lock } from "lucide-react";
import { WALLET_EVENT } from "../economy/wallet";
import { readSamples } from "../focus/samples";
import { tr } from "../i18n";
import { href } from "../navigation";
import { AudioBus } from "../rush/audio";
import { useBalance } from "../ui";
import { readWard } from "./care";
import { nameOf, readLevels } from "./departments";
import { person, portrait } from "./people";
import { pickLook, readRoom, readSpots, ROOM_MAX, ROOM_PARTS, roomPrice, shownRoom, SPOTS, upgradeRoom, upgradeSpot, type RoomPart } from "./room";
import RoomArt from "./RoomArt";
import { pickSky, readSky, SKIES } from "./sky";
import { Burst, useUpgrade } from "./Upgrade";
import { trf } from "./words";
import "./hospital.css";

const sound = new AudioBus();
const sessions = () => readSamples(localStorage);
const read = () => ({ room: readRoom(localStorage), spots: readSpots(localStorage), look: shownRoom(localStorage), sky: readSky(localStorage), depts: readLevels(localStorage), patient: person(readWard(localStorage) ?? { patient: 0 }) });

/** The Shop's hospital tab: everything for the patient room and the street, bought once and then swapped freely. */
export default function HospitalShop() {
  const [s, setS] = useState(read), coins = useBalance(), preview = useRef<HTMLDivElement>(null), { charging, built, start } = useUpgrade();
  useEffect(() => {
    const refresh = () => setS(read());
    window.addEventListener("storage", refresh); // the account may bring things bought on another device
    return () => window.removeEventListener("storage", refresh);
  }, []);
  const saved = () => { setS(read()); window.dispatchEvent(new Event(WALLET_EVENT)); };
  const buy = (id: string, name: string, level: number, of: number, done: unknown) => {
    if (!done) return;
    preview.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    start(id, trf("{name} is here!", { name }), level, of, saved);
  };
  const card = (key: string, name: string, art: ReactNode, on: boolean, action: ReactNode) => (
    <article key={key} className={"cosmetic-card hs-goods" + (on ? " on" : "")}><div className="cosmetic-art">{art}</div><b>{name}</b>{action}</article>
  );
  /** Level `n` of a wall, floor or equipment spot, by what the student has: use it, buy it, or what it waits for. */
  const action = (id: string, n: number, owned: number, price: number, needs: string | null, purchase: () => void) => {
    const on = (s.look.room[id as RoomPart] ?? s.look.spots[id]) === n, wall = id in ROOM_PARTS;
    if (n <= owned) return on && wall
      ? <span className="shop-wear"><Check /> {tr("In your room")}</span>
      : <button type="button" className="shop-wear" aria-pressed={on} onClick={() => { pickLook(localStorage, id, on ? 0 : n); saved(); }}>{on ? <><Check /> {tr("Put away")}</> : tr("Use it")}</button>;
    if (n > owned + 1) return <span className="shop-wear locked"><Lock /> {trf("After level {n}", { n: n - 1 })}</span>;
    if (needs) return <a className="shop-wear locked" href={href("My Hospital")}><Lock /> {needs}</a>;
    return <button type="button" className="mp-claim" disabled={!!charging || coins < price} onClick={purchase}>{coins < price ? <Lock /> : <Coins />} {price.toLocaleString("en-US")}</button>;
  };
  return (
    <div className="drinks-page hs-shop">
      <div className="hs-shop-top" ref={preview}>
        <div className={"hs-scene" + (charging ? " charging" : "")} role="img" aria-label={tr("Your patient room")}>
          <RoomArt {...s.look} fresh={built?.id}>{portrait(s.patient, "asleep").map(src => <img key={src} className="hs-patient" src={src} alt="" />)}</RoomArt>
          {built && <Burst key={built.at} {...built} />}
        </div>
        <p className="mp-intro">{tr("Buy things for your hospital, then change them whenever you like. What you bought stays yours.")} <a href={href("My Hospital")}>{tr("Open my hospital")}</a></p>
      </div>
      <h3>{tr("Walls and floor")}</h3>
      <div className="cosmetic-grid">
        {(Object.keys(ROOM_PARTS) as RoomPart[]).flatMap(part => Array.from({ length: ROOM_MAX }, (_, i) => {
          const n = i + 1, name = trf("{name} · level {n}", { name: tr(ROOM_PARTS[part]), n });
          return card(part + n, name, <img className={"hs-goods-wall " + part} src={`/hospital/room/${part}_${n}.webp`} alt="" loading="lazy" />, s.look.room[part] === n,
            action(part, n, s.room[part], roomPrice(n), null, () => buy(part, name, n, ROOM_MAX, upgradeRoom(localStorage, sessions(), part))));
        }))}
      </div>
      <h3>{tr("Room equipment")}</h3>
      <div className="cosmetic-grid">
        {SPOTS.flatMap(spot => spot.levels.map((l, i) => {
          const n = i + 1, name = tr(l.name), needs = s.depts[l.dept] < l.deptLevel ? trf("Needs {what}", { what: trf("{dept} level {n}", { dept: tr(nameOf(l.dept)), n: l.deptLevel }) }) : null;
          return card(spot.id + n, name, <img src={`/hospital/devices/${spot.id}-${n}.webp`} alt="" loading="lazy" />, s.look.spots[spot.id] === n,
            action(spot.id, n, s.spots[spot.id], l.price, needs, () => buy(spot.id, name, n, spot.levels.length, upgradeSpot(localStorage, sessions(), spot.id))));
        }))}
      </div>
      <h3>{tr("Hospital atmosphere")}</h3>
      <div className="cosmetic-grid wide">
        {SKIES.map(({ id, name, price }) => {
          const on = s.sky.on === id, mine = s.sky.owned.includes(id);
          const choose = () => { if (!pickSky(localStorage, sessions(), id)) return; if (!mine) { sound.unlock(); sound.play("coin"); } saved(); };
          return card(id, tr(name), <span className={"hs-goods-sky " + id}><img src={`/hospital/outside${id === "night" ? "-night" : ""}.webp`} alt="" loading="lazy" /><i className="hs-sky" /></span>, on,
            on ? <span className="shop-wear"><Check /> {tr("On your street")}</span>
              : mine ? <button type="button" className="shop-wear" onClick={choose}>{tr("Use it")}</button>
              : <button type="button" className="mp-claim" disabled={coins < price} onClick={choose}>{coins < price ? <Lock /> : <Coins />} {price.toLocaleString("en-US")}</button>);
        })}
      </div>
    </div>
  );
}
