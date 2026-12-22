import { useContext, useEffect, useRef, useState } from "react";
import { drawDoctor, Sparkles } from "./Profile";
import { loadLook, playerLook, LOOK_EVENT, type Look } from "./colors";
import { CardContext } from "../cloud/card";
import { tr } from "../i18n";

// Crops of the 1024px front art: the body for result screens, the head for the header.
const crops = { body: [300, 64, 424, 912], head: [342, 96, 340, 340], face: [352, 116, 320, 328] } as const;

/** The player's doctor as built in the Profile editor. */
export function Portrait({ className = "player-portrait", crop = "body", look }: { className?: string; crop?: keyof typeof crops; look?: Look }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let live = true;
    const full = document.createElement("canvas");
    drawDoctor(full, look ?? loadLook(localStorage), "front", () => live).then(() => {
      const c = ref.current;
      if (!live || !c) return;
      const [x, y, w, h] = crops[crop], s = full.width / 1024;
      c.width = w; c.height = h;
      c.getContext("2d")!.drawImage(full, x * s, y * s, w * s, h * s, 0, 0, w, h);
    }, () => {});
    return () => { live = false; };
  }, [look, crop]);
  const canvas = <canvas ref={ref} className={className} role="img" aria-label={tr("Your doctor")} />;
  if (crop !== "body" || (look ?? loadLook(localStorage)).outfit !== "legendary") return canvas;
  const [x, y, w, h] = crops.body;
  return (
    <span className="legend-wrap">
      {canvas}
      <Sparkles gender={(look ?? loadLook(localStorage)).gender} style={{ backgroundSize: `${(1024 / w) * 100}% ${(1024 / h) * 100}%`, backgroundPosition: `${(x / (1024 - w)) * 100}% ${(y / (1024 - h)) * 100}%` }} />
    </span>
  );
}

/** Header avatar: the player's doctor's head, redrawn when the Profile editor changes it. */
export function HeaderAvatar() {
  const account = useContext(CardContext), [, redraw] = useState(0);
  useEffect(() => {
    const on = () => redraw((n) => n + 1);
    addEventListener(LOOK_EVENT, on);
    return () => removeEventListener(LOOK_EVENT, on);
  }, []);
  const look = playerLook(account?.card), key = JSON.stringify(look);
  return <Portrait key={key} className="avatar" crop="head" look={look} />;
}
