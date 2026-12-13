import { useEffect, useRef } from "react";
import { drawDoctor } from "./Profile";
import { loadLook } from "./colors";

// Body crop of the 1024px front art.
const body = [300, 64, 424, 912] as const;

/** The player's doctor as built in the Profile editor, for game result screens. */
export function Portrait({ className = "player-portrait" }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let live = true;
    const full = document.createElement("canvas");
    drawDoctor(full, loadLook(localStorage), "front", () => live).then(() => {
      const c = ref.current;
      if (!live || !c) return;
      const [x, y, w, h] = body, s = full.width / 1024;
      c.width = w; c.height = h;
      c.getContext("2d")!.drawImage(full, x * s, y * s, w * s, h * s, 0, 0, w, h);
    }, () => {});
    return () => { live = false; };
  }, []);
  return <canvas ref={ref} className={className} role="img" aria-label="Your doctor" />;
}
