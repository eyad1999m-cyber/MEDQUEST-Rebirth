import type { CSSProperties } from "react";
import type { AnyWeapon } from "../shop/cosmetics";
import { shotArt, weaponArt } from "./weapons";
import "./weapon-art.css";

/** The weapon glowing in place, with its shot flying under it. */
export function WeaponArt({ id, shot = true }: { id: AnyWeapon; shot?: boolean }) {
  return (
    <span className="weapon-art" aria-hidden="true">
      <i className="weapon-pic" style={{ "--art": `url(${weaponArt(id)})` } as CSSProperties} />
      {shot && <i className="weapon-shot" style={{ "--art": `url(${shotArt(id)})` } as CSSProperties} />}
    </span>
  );
}
