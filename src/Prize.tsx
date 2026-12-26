import { useContext, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Confetti } from "./Confetti";
import { Thumb } from "./LevelTrack";
import { CardContext } from "./cloud/card";
import { loadLook, LOOK_EVENT, playerLook, saveLook, type Outfit } from "./avatar/colors";
import { loadDesk, toggle, wearChair, type Chair, type Item } from "./cloud/roomArt";
import { readCosmetics, wear, type Worn } from "./shop/cosmetics";
import { play } from "./battle/sfx";
import { tr } from "./i18n";
import { trf } from "./hospital/words";

// The prize card: confetti, a picture of what you got, and Equip now / Continue. Shown after a Shop purchase.
export type Prize = { kind: string; id: string; name: string };
const EVENT = "medquest:prize";
export const announce = (p: Prize) => dispatchEvent(new CustomEvent(EVENT, { detail: p }));
const wearable = ["frame", "background", "pet", "title", "color", "font", "weapon"];

export function Prizes() {
  const account = useContext(CardContext), [queue, setQueue] = useState<Prize[]>([]), card = useRef<HTMLDivElement>(null), p = queue[0];
  useEffect(() => {
    const on = (e: Event) => { setQueue((q) => [...q, (e as CustomEvent<Prize>).detail]); play("win"); };
    addEventListener(EVENT, on);
    return () => removeEventListener(EVENT, on);
  }, []);
  if (!p) return null;
  const done = () => setQueue((q) => q.slice(1));
  // Already worn (a chair is worn when bought), or nothing to wear (a room design, a drink).
  const worn = p.kind === "chair" ? loadDesk(localStorage).chair === p.id : wearable.includes(p.kind) ? readCosmetics(localStorage)[p.kind as Worn] === p.id : p.kind === "outfit" ? playerLook(account?.card).outfit === p.id : false;
  const canWear = !worn && (wearable.includes(p.kind) || ["outfit", "chair", "desk"].includes(p.kind));
  function equip() {
    if (wearable.includes(p.kind)) wear(localStorage, p.kind as Worn, p.id);
    else if (p.kind === "chair") wearChair(localStorage, p.id as Chair);
    else if (p.kind === "desk") toggle(localStorage, p.id as Item);
    else if (p.kind === "outfit") {
      const next = { ...loadLook(localStorage), ...playerLook(account?.card), outfit: p.id as Outfit };
      saveLook(localStorage, next);
      account?.saveAvatar(next);
      dispatchEvent(new Event(LOOK_EVENT));
    }
    done();
  }
  return createPortal(
    <div className="gift-modal" role="dialog" aria-modal="true" aria-label={p.name} onKeyDown={(e) => e.key === "Escape" && done()}>
      <Confetti key={p.kind + p.id} target={card} />
      <div className="gift-card prize-card" ref={card}>
        <div className="prize-art"><Thumb g={{ kind: p.kind as never, id: p.id, name: p.name, level: 0 }} /></div>
        <h2>{p.name}</h2>
        <p>{tr("It's yours!")}</p>
        <div className="row gift-actions">
          {canWear && <button className="action" autoFocus onClick={equip}>{tr("Equip now")}</button>}
          <button className={canWear ? "gift-no" : "action"} autoFocus={!canWear} onClick={done}>{tr("Continue")}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

type Reward = { xp: number; coins: number; pills: number; boost?: boolean };
/** Claiming a reward: coins and pills tumble into one box together, the confetti falls onto the card, and Take it closes it. */
export function RewardCard({ name, reward, title, close }: { name: string; reward: Reward; title?: string; close: () => void }) {
  const card = useRef<HTMLDivElement>(null);
  useEffect(() => { play("win"); const k = (e: KeyboardEvent) => e.key === "Escape" && close(); addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [close]);
  const bits = [...Array(reward.coins > 0 ? 6 : 0).fill("coin"), ...Array(reward.pills > 0 ? 5 : 0).fill("pill")].sort((a, b) => (a < b ? 1 : -1)).map((k, i, all) => all[(i * 5) % all.length]);
  return createPortal(
    <div className="gift-modal" role="dialog" aria-modal="true" aria-label={name}>
      <Confetti target={card} />
      <div className="gift-card prize-card" ref={card}>
        <div className="reward-box" aria-hidden="true">
          {bits.map((k, i) => k === "coin" ? <i key={i} className="rb coin" style={{ "--i": i, left: `${6 + ((i * 29) % 62)}%`, bottom: 3 + (i % 3) * 13 } as React.CSSProperties}>✦</i> : <img decoding="async" key={i} className="rb pill" style={{ "--i": i, left: `${6 + ((i * 29) % 62)}%`, bottom: 3 + (i % 3) * 13 } as React.CSSProperties} src="./pill.webp" alt="" />)}
        </div>
        <h2>{name}</h2>
        <p className="reward-line">
          {[reward.xp > 0 && trf("+{n} XP", { n: reward.xp }), reward.coins > 0 && trf("+{n} coins", { n: reward.coins }), reward.pills > 0 && trf("+{n} pills", { n: reward.pills })].filter(Boolean).join(" · ")}
          {reward.boost && <><br />{tr("Double XP for 30 minutes")}</>}
          {title && <><br />{trf("New title: {t}", { t: title })}</>}
        </p>
        <div className="row gift-actions"><button className="action" autoFocus onClick={close}>{tr("Take it")}</button></div>
      </div>
    </div>,
    document.body,
  );
}
