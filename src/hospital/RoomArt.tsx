import type { ReactNode } from "react";
import { SPOTS, type RoomLevels } from "./room";

const art = (name: string) => `/hospital/${name}.webp`;

/** The patient room as it is now: walls, floor, the given patient, equipment and blood stand. */
export default function RoomArt({ room, spots, fresh, children }: {
  room: RoomLevels; spots: Record<string, number>;
  /** The wall, floor or equipment spot just upgraded. */
  fresh?: string; children?: ReactNode;
}) {
  return (
    <>
      {(["floor", "left", "right"] as const).map(k => <img decoding="async" key={k} className={"hs-room" + (fresh === k ? " fresh" : "")} src={art(`room/${k}_${room[k]}`)} alt="" />)}
      {children}
      {SPOTS.filter(s => spots[s.id]).map(s => <img decoding="async" key={s.id} className={"hs-device" + (fresh === s.id ? " fresh" : "")} alt="" src={art(`devices/${s.id}-${spots[s.id]}`)}
        style={{ left: s.x + "%", top: s.y + "%", height: s.levels[spots[s.id] - 1].h + "%", zIndex: s.y }} />)}
      <img decoding="async" className="hs-device hs-blood-stand" src={art("devices/blood")} alt="" />
    </>
  );
}
