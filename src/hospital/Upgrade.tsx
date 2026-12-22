import { useEffect, useRef, useState, type CSSProperties } from "react";
import { AudioBus } from "../rush/audio";
import { tr } from "../i18n";
import { trf } from "./words";

/** How long the build-up lasts before the new level shows (also --charge in hospital.css). */
const CHARGE = 1000, SHOW = 3200, PIECES = 26;
const colours = ["#f3d98b", "#8fe9d1", "#ff9fb2", "#7cc7ff", "#ffffff"];
const cheers = ["Beautiful work, doctor!", "Your focus built this.", "Your patients will love it.", "The hospital is growing!", "Every minute counted."];
const sound = new AudioBus();
export type Built = { id: string; title: string; level: number; of: number; cheer: string; at: number };

/** One upgrade at a time: a short build-up, then the reveal. The purchase itself is already saved when this starts. */
export function useUpgrade() {
  const [charging, setCharging] = useState<string | null>(null), [built, setBuilt] = useState<Built | null>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const start = (id: string, title: string, level: number, of: number, reveal: () => void) => {
    const later = (ms: number, run: () => void) => { timers.current.push(window.setTimeout(run, ms)); };
    timers.current.forEach(clearTimeout); timers.current = [];
    setBuilt(null); setCharging(id);
    sound.unlock(); sound.play("coin"); later(CHARGE - 550, () => sound.play("boost"));
    later(CHARGE, () => {
      reveal(); setCharging(null); setBuilt({ id, title, level, of, at: Date.now(), cheer: cheers[Math.floor(Math.random() * cheers.length)] });
      sound.play(level === of ? "victory" : "combo");
    });
    for (let i = 0; i < level; i++) later(CHARGE + 450 + i * 220, () => sound.play("correct")); // one per star
    later(CHARGE + SHOW, () => setBuilt(null));
  };
  return { charging, built, start };
}

/** Light, confetti and the new level, laid over the thing that was upgraded. */
export function Burst({ title, level, of, cheer }: Built) {
  return (
    <div className="hs-burst" role="status">
      <i className="hs-rays" /><i className="hs-flash" />
      {Array.from({ length: PIECES }, (_, i) => <i key={i} className="hs-confetti" style={{
        "--a": `${i * 360 / PIECES}deg`, "--far": `${90 + i * 37 % 80}px`, "--late": `${i % 5 * 40}ms`, background: colours[i % colours.length],
      } as CSSProperties} />)}
      <p className="hs-win">
        <b>{title}</b>
        <span aria-label={trf("Level {n} of {of}", { n: level, of })}>{Array.from({ length: of }, (_, i) => <i key={i} className={i < level ? "on" : ""} style={{ "--i": i } as CSSProperties}>★</i>)}</span>
        <small>{tr(cheer)}</small>
      </p>
    </div>
  );
}
