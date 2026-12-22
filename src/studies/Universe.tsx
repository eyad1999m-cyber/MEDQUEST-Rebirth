import { useRef, useState } from "react";
import { ArrowLeft, Network } from "lucide-react";
import type { Book } from "../bookTopics";
import { readPlans } from "../planner/plan";
import { useLeave, useZoom } from "../hospital/useZoom";
import KnowledgeMap from "./KnowledgeMap";
import { lectures, percent, readMarks } from "./progress";

export type Galaxy = { id: string; name: string; subject: string; book: Book };
const COLORS = ["#8f6bff", "#2fc6d6", "#ff8a5c", "#ff6fb5", "#5fd38d", "#ffc44d"];
const W = 1000, H = 560;
/** Two spiral arms of dots; deterministic so a galaxy never changes shape between renders. */
const arms = (R: number) => [0, 1].flatMap(a => Array.from({ length: 30 }, (_, i) => {
  const t = (i + 1) / 30, ang = t * 3.4 + a * Math.PI, r = 10 + t * R;
  return { x: Math.cos(ang) * r, y: Math.sin(ang) * r * 0.62, s: 2.6 - t * 1.6, o: 1 - t * 0.55 };
}));

/** Every study book is a galaxy. Zoom in (wheel up, pinch out, or click) to land among its planets; zoom out to see them all again. */
function Sky({ galaxies, enterGalaxy }: { galaxies: Galaxy[]; enterGalaxy: (id: string) => void }) {
  const [hover, setHover] = useState<string>(), [leaving, leave] = useLeave(650), [origin, setOrigin] = useState("50% 50%"), uid = useRef(Math.random().toString(36).slice(2, 7)).current;
  const cols = Math.ceil(Math.sqrt(galaxies.length * 1.8)), rows = Math.ceil(galaxies.length / cols);
  const pos = (i: number) => ({ x: ((i % cols) + 0.5) * (W / cols), y: (Math.floor(i / cols) + 0.5) * (H / rows) });
  const enter = (id: string) => { const i = galaxies.findIndex(g => g.id === id), p = pos(i); setOrigin(`${(p.x / W) * 100}% ${(p.y / H) * 100}%`); leave(() => enterGalaxy(id)); };
  const universe = useZoom({ onIn: hover ? () => enter(hover) : undefined });
  const R = Math.min(W / cols, H / rows) * 0.36;
  return (
    <section className="km uv" aria-label="Your study galaxies" ref={universe}>
      <div className="km-head"><h4><Network /> <span>Your <em>Universe</em></span></h4><small className="uv-hint">Hover a galaxy and scroll up, or tap it, to fly in</small></div>
      <svg className={"km-svg uv-svg" + (leaving ? " leaving" : "")} viewBox={`0 0 ${W} ${H}`} style={{ aspectRatio: `${W} / ${H}`, transformOrigin: origin }} role="group" aria-label={`${galaxies.length} galaxies`}>
        <defs>{galaxies.map((x, i) => <radialGradient key={x.id} id={`${uid}-g${i}`}><stop offset="0" stopColor="#fff" stopOpacity=".95" /><stop offset=".25" stopColor={COLORS[i % COLORS.length]} stopOpacity=".7" /><stop offset="1" stopColor={COLORS[i % COLORS.length]} stopOpacity="0" /></radialGradient>)}</defs>
        {galaxies.map((x, i) => {
          const p = pos(i), list = lectures(x.book, readMarks(localStorage)), studied = list.filter(l => l.studied).length, pct = percent(studied, list.length), c = COLORS[i % COLORS.length], arc = 2 * Math.PI * (R + 14);
          return (
            <g key={x.id} transform={`translate(${p.x},${p.y})`} tabIndex={0} role="button" className={"uv-galaxy" + (hover === x.id ? " hover" : "")}
              aria-label={`${x.name}: ${studied} of ${list.length} lectures studied`}
              onPointerEnter={() => setHover(x.id)} onPointerLeave={() => setHover(undefined)} onClick={() => enter(x.id)}
              onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); enter(x.id); } }}>
              <circle r={R + 30} className="uv-hit" />
              <circle r={R * 1.25} fill={`url(#${uid}-g${i})`} />
              <g className="uv-spin">{arms(R).map((d, k) => <circle key={k} cx={d.x} cy={d.y} r={d.s} fill={c} opacity={d.o} />)}</g>
              <circle r={R + 14} className="uv-ring" />
              <circle r={R + 14} className="uv-prog" stroke={c} strokeDasharray={`${(arc * pct) / 100} ${arc}`} transform="rotate(-90)" />
              <text className="km-sun-name" y={R + 40}>{x.name.length > 28 ? x.name.slice(0, 27) + "…" : x.name}</text>
              <text className="uv-sub" y={R + 56}>{x.subject} · {studied}/{list.length} studied · {pct}%</text>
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
