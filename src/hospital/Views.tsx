import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { readWard } from "./care";
import { departments, readLevels, type DepartmentId } from "./departments";
import { person, portrait } from "./people";
import { shownRoom, SPOTS } from "./room";
import { readSky } from "./sky";

/** The move's length, also --move in hospital.css. */
const MOVE = 850;
/** On a very slow connection the next view opens after this long, with or without its pictures. */
const PATIENCE = 6000;

export const tileArt = (id: DepartmentId, level: number) => `/hospital/dept/${id}-${Math.max(1, level)}.webp`;
export const streetArt = (sky: string) => `/hospital/outside${sky === "night" ? "-night" : ""}.webp`;
export const gardenArt = (sky: string) => `/hospital/garden${sky === "night" ? "-night" : ""}.webp`;

const warmed = new Map<string, HTMLImageElement>(); // kept, so the browser does not drop them before they are shown
/** Loads pictures ahead of time. */
export function warm(urls: string[]) {
  for (const url of urls) if (!warmed.has(url)) { const img = new Image(); img.src = url; warmed.set(url, img); }
}
/** Every picture of the hospital as it is now: the room first, then the street and the departments. */
export function warmHospital(storage: Storage = localStorage) {
  const { room, spots } = shownRoom(storage), sky = readSky(storage).on, levels = readLevels(storage), ward = readWard(storage);
  warm([
    ...Object.entries(room).map(([part, n]) => `/hospital/room/${part}_${n}.webp`), "/hospital/devices/blood.webp",
    ...SPOTS.filter(s => spots[s.id]).map(s => `/hospital/devices/${s.id}-${spots[s.id]}.webp`),
    ...(ward ? [...portrait(person(ward), "asleep"), ...portrait(person(ward), "awake")] : []),
    streetArt(sky), gardenArt(sky), ...departments.filter(d => d.id !== "room").map(d => tileArt(d.id, levels[d.id])),
  ]);
}

/** Shows one view at a time. The next one is prepared out of sight until its pictures are ready, then the two blend:
    the camera moves in when `depth` grows, out when it shrinks. */
export default function Views({ at, depth, children }: { at: string; depth: number; children: ReactNode }) {
  type Shown = { at: string; depth: number; node: ReactNode };
  const [now, setNow] = useState<Shown>({ at, depth, node: null }), [gone, setGone] = useState<Shown | null>(null);
  const [phase, setPhase] = useState<"wait" | "move" | "still">("wait"), last = useRef<ReactNode>(children), next = useRef<HTMLDivElement>(null);
  if (now.at !== at) { // while the last change still waits, its view was never seen: keep the one on screen
    if (phase !== "wait" || !gone) setGone({ ...now, node: last.current });
    else if (gone.at === at) setGone(null);
    setNow({ at, depth, node: null }); setPhase("wait");
  }
  useEffect(() => { last.current = children; });
  useLayoutEffect(() => {
    let live = true, timer = 0;
    const pictures = [...next.current!.querySelectorAll("img")].filter(i => i.loading !== "lazy").map(i => i.decode().catch(() => {})); // a missing picture must not lock the door
    const late = window.setTimeout(go, PATIENCE);
    function go() {
      if (!live || timer) return;
      clearTimeout(late); setPhase("move"); timer = window.setTimeout(() => { setGone(null); setPhase("still"); }, MOVE);
    }
    void Promise.all(pictures).then(go);
    return () => { live = false; clearTimeout(late); clearTimeout(timer); };
  }, [at]);
  const way = !gone || gone.depth === depth || !gone.depth || !depth ? "fade" : depth > gone.depth ? "in" : "out";
  return (
    <div className={`hs-views ${phase} ${way}`} aria-busy={phase === "wait"}>
      {gone && <div key={gone.at} className="hs-gone" inert>{gone.node}</div>}
      <div key={at} ref={next} className="hs-now">{children}</div>
      {phase === "wait" && <i className="hs-wait" aria-hidden="true" />}
    </div>
  );
}
