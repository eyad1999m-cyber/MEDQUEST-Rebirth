import { useRef, useState } from "react";
import { ArrowLeft, Network } from "lucide-react";
import type { Book } from "../bookTopics";
import { readPlans } from "../planner/plan";
import { useLeave, useZoom } from "../hospital/useZoom";
import KnowledgeMap from "./KnowledgeMap";
import { lectures, percent, readMarks } from "./progress";

export type Galaxy = { id: string; name: string; subject: string; book: Book };
const COLORS = ["#8f6bff", "#2fc6d6", "#ff8a5c", "#ff6fb5", "#5fd38d", "#ffc44d"];
const tilt = (id: string) => (hash(id) % 70) - 35;
const W = 1000, H = 560;
const hash = (s: string) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);
/** A real-looking galaxy: a dense warm core, a bar on some, and 2-4 logarithmic arms of scattered stars. Seeded, so it never changes shape. */
const cache = new Map<string, ReturnType<typeof make>>();
const stars = (id: string, R: number, tint: string) => { const k = id + R + tint; if (!cache.has(k)) cache.set(k, make(id, R, tint)); return cache.get(k)!; };
function make(id: string, R: number, tint: string) {
  let a = hash(id) >>> 0;
  const rnd = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const gauss = () => Math.sqrt(-2 * Math.log(rnd() || 1e-9)) * Math.cos(2 * Math.PI * rnd());
  const kind = Math.floor(rnd() * 3), armCount = kind === 1 ? 4 : 2, bar = kind === 2, twist = 1.7 + rnd() * 0.9, off = rnd() * 6.28;
  const out: { x: number; y: number; r: number; o: number; c: string }[] = [];
  const add = (x: number, y: number, r: number, o: number, c: string) => out.push({ x, y, r, o, c });
  for (let i = 0; i < 90; i++) { const d = Math.abs(gauss()) * R * 0.1, t = rnd() * 6.28; add(Math.cos(t) * d, Math.sin(t) * d, 0.5 + rnd() * 1.4, 0.6 + rnd() * 0.4, rnd() < 0.7 ? "#fff3d6" : "#ffd9a0"); } // bulge
  if (bar) for (let i = 0; i < 60; i++) { const u = (rnd() * 2 - 1) * R * 0.34; add(u + gauss() * 2, gauss() * R * 0.035, 0.5 + rnd() * 1.1, 0.5 + rnd() * 0.4, "#ffe7bd"); }
  const start = bar ? R * 0.34 : R * 0.12;
  for (let arm = 0; arm < armCount; arm++) for (let i = 0; i < 320; i++) {
    const t = Math.pow(rnd(), 0.8), r = start + t * (R - start), ang = off + (arm * 2 * Math.PI) / armCount + t * twist * 1.7 + (bar ? (arm % 2 ? Math.PI : 0) : 0) * 0;
    const spread = (0.018 + t * 0.03) * R, x = Math.cos(ang) * r + gauss() * spread, y = Math.sin(ang) * r + gauss() * spread, k = rnd();
    add(x, y, 0.45 + rnd() * (1.5 - t * 0.6), (0.95 - t * 0.45) * (0.6 + rnd() * 0.4), k < 0.55 ? tint : k < 0.85 ? "#cfe4ff" : k < 0.95 ? "#ff9fd0" : "#fff3d6");
  }
  for (let i = 0; i < 40; i++) { const t = rnd() * 6.28, r = R * (0.5 + rnd() * 0.6); add(Math.cos(t) * r, Math.sin(t) * r, 0.4 + rnd() * 0.6, 0.25 + rnd() * 0.25, "#cfe4ff"); } // faint halo
  return out;
}

/** Every study book is a galaxy. Zoom in (wheel up, pinch out, or click) to land among its planets; zoom out to see them all again. */
function Sky({ galaxies, enterGalaxy }: { galaxies: Galaxy[]; enterGalaxy: (id: string) => void }) {
  const [hover, setHover] = useState<string>(), [leaving, leave] = useLeave(650), [origin, setOrigin] = useState("50% 50%"), uid = useRef(Math.random().toString(36).slice(2, 7)).current;
  const cols = Math.ceil(Math.sqrt(galaxies.length * 1.8)), rows = Math.ceil(galaxies.length / cols);
  const pos = (i: number) => ({ x: ((i % cols) + 0.5) * (W / cols), y: (Math.floor(i / cols) + 0.5) * (H / rows) });
  const enter = (id: string) => { const i = galaxies.findIndex(g => g.id === id), p = pos(i); setOrigin(`${(p.x / W) * 100}% ${(p.y / H) * 100}%`); leave(() => enterGalaxy(id)); };
  const universe = useZoom({ onIn: hover ? () => enter(hover) : undefined });
  const R = Math.min(W / cols, H / rows) * 0.48;
  return (
    <section className="km uv" aria-label="Your study galaxies" ref={universe}>
      <div className="km-head"><h4><Network /> <span>Your <em>Universe</em></span></h4><small className="uv-hint">Hover a galaxy and scroll up, or tap it, to fly in</small></div>
      <svg className={"km-svg uv-svg" + (leaving ? " leaving" : "")} viewBox={`0 0 ${W} ${H}`} style={{ aspectRatio: `${W} / ${H}`, transformOrigin: origin }} role="group" aria-label={`${galaxies.length} galaxies`}>
        <defs>{galaxies.map((x, i) => <radialGradient key={x.id} id={`${uid}-g${i}`}><stop offset="0" stopColor="#fff" stopOpacity=".55" /><stop offset=".3" stopColor={COLORS[i % COLORS.length]} stopOpacity=".22" /><stop offset="1" stopColor={COLORS[i % COLORS.length]} stopOpacity="0" /></radialGradient>)}</defs>
        {galaxies.map((x, i) => {
          const p = pos(i), list = lectures(x.book, readMarks(localStorage)), studied = list.filter(l => l.studied).length, pct = percent(studied, list.length), c = COLORS[i % COLORS.length];
          return (
            <g key={x.id} transform={`translate(${p.x},${p.y})`} tabIndex={0} role="button" className={"uv-galaxy" + (hover === x.id ? " hover" : "")}
              aria-label={`${x.name}: ${studied} of ${list.length} lectures studied`}
              onPointerEnter={() => setHover(x.id)} onPointerLeave={() => setHover(undefined)} onClick={() => enter(x.id)}
              onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); enter(x.id); } }}>
              <circle r={R + 30} className="uv-hit" />
              <g transform={`rotate(${tilt(x.id)}) scale(1 .58)`}>
                <circle r={R * 0.9} fill={`url(#${uid}-g${i})`} />
                <g className="uv-spin">{stars(x.id, R, c).map((d, k) => <circle key={k} cx={d.x} cy={d.y} r={d.r} fill={d.c} opacity={d.o} />)}</g>
                <circle r={R * 0.07} fill="#fff8e6" opacity=".85" style={{ filter: "blur(2.5px)" }} />
              </g>
              <text className="km-sun-name" y={R * 0.62 + 34}>{x.name.length > 28 ? x.name.slice(0, 27) + "…" : x.name}</text>
              <text className="uv-sub" y={R * 0.62 + 50}>{x.subject} · {studied}/{list.length} studied · {pct}%</text>
              <rect className="uv-bar" x={-45} y={R * 0.62 + 58} width={90} height={3} rx={1.5} />
              <rect className="uv-barfill" x={-45} y={R * 0.62 + 58} width={0.9 * pct} height={3} rx={1.5} fill={c} />
            </g>
          );
        })}
      </svg>
    </section>
  );
}

function Inside({ g, back, refresh }: { g: Galaxy; back: () => void; refresh: () => void }) {
  const planets = useZoom({ onOut: back }), list = lectures(g.book, readMarks(localStorage));
  return (
    <section className="uv-inside" ref={planets}>
      <button className="uv-back" onClick={back}><ArrowLeft /> All galaxies</button>
      <KnowledgeMap book={g.book} list={list} plans={readPlans()} changed={refresh} />
    </section>
  );
}

export default function Universe({ galaxies, refresh }: { galaxies: Galaxy[]; refresh: () => void }) {
  const [inside, setInside] = useState<string>(), g = galaxies.find(x => x.id === inside);
  return g ? <Inside g={g} back={() => setInside(undefined)} refresh={refresh} /> : <Sky galaxies={galaxies} enterGalaxy={setInside} />;
}
