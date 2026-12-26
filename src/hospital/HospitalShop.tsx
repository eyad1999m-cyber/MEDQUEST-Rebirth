import { useEffect, useRef, useState } from "react";
import { WALLET_EVENT } from "../economy/wallet";
import { tr } from "../i18n";
import { href } from "../navigation";
import { readWard } from "./care";
import { person, portrait } from "./people";
import { shownRoom } from "./room";
import RoomArt from "./RoomArt";
import RoomStudio from "./RoomStudio";
import { Burst, useUpgrade } from "./Upgrade";
import "./hospital.css";

const read = () => ({ look: shownRoom(localStorage), patient: person(readWard(localStorage) ?? { patient: 0 }) });

/** The Shop's hospital tab: the student's room, and the studio that sells and swaps everything in it. */
export default function HospitalShop() {
  const [{ look, patient }, setShown] = useState(read), { charging, built, start } = useUpgrade(), preview = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const refresh = () => setShown(read());
    window.addEventListener("storage", refresh); // the account may bring things bought on another device
    return () => window.removeEventListener("storage", refresh);
  }, []);
  const changed = () => { setShown(read()); window.dispatchEvent(new Event(WALLET_EVENT)); };
  return (
    <div className="hs-shop">
      <div className="hs-shop-room" ref={preview}>
        <div className={"hs-scene" + (charging ? " charging" : "")} role="img" aria-label={tr("Your patient room")}>
          <RoomArt {...look} fresh={built?.id}>{portrait(patient, "asleep").map(src => <img decoding="async" key={src} className="hs-patient" src={src} alt="" />)}</RoomArt>
          {built && <Burst key={built.at} {...built} />}
        </div>
        <a href={href("My Hospital")}>{tr("Open my hospital")}</a>
      </div>
      <RoomStudio skies charging={charging} changed={changed} start={(...sale) => { preview.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); start(...sale); }} />
    </div>
  );
}
