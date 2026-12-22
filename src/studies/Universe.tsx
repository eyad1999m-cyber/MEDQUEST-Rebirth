import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowLeft, Network } from "lucide-react";
import type { Book } from "../bookTopics";
import { readPlans } from "../planner/plan";
import { useZoom } from "../hospital/useZoom";
import { tr } from "../i18n";
import { trf } from "../hospital/words";
import KnowledgeMap from "./KnowledgeMap";
import { lectures, percent, readMarks } from "./progress";

export type Galaxy = { id: string; name: string; subject: string; book: Book };
const COLORS = ["#8f6bff", "#2fc6d6", "#ff8a5c", "#ff6fb5", "#5fd38d", "#ffc44d"];
const tilt = (id: string) => (hash(id) % 35);
const W = 1000, H = 560;
const hash = (s: string) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);
/** A real-looking galaxy: a dense warm core, a bar on some, and 2-4 logarithmic arms of scattered stars. Seeded, so it never changes shape. */
function make(id: string, R: number, tint: string, k: number) {
  let a = hash(id) >>> 0;
  const rnd = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const gauss = () => Math.sqrt(-2 * Math.log(rnd() || 1e-9)) * Math.cos(2 * Math.PI * rnd());
  const kind = Math.floor(rnd() * 3), armCount = kind === 1 ? 4 : 2, bar = kind === 2, twist = 1.7 + rnd() * 0.9, off = rnd() * 6.28;
  const out: { x: number; y: number; r: number; o: number; c: string; arm?: boolean }[] = [];
  const add = (x: number, y: number, r: number, o: number, c: string, arm?: boolean) => out.push({ x, y, r: r * k, o, c, arm });
  for (let i = 0; i < 260; i++) { const d = Math.abs(gauss()) * R * 0.1, t = rnd() * 6.28; add(Math.cos(t) * d, Math.sin(t) * d, 0.5 + rnd() * 1.4, 0.6 + rnd() * 0.4, rnd() < 0.7 ? "#fff3d6" : "#ffd9a0"); } // bulge
  if (bar) for (let i = 0; i < 200; i++) { const u = (rnd() * 2 - 1) * R * 0.34; add(u + gauss() * 2 * k, gauss() * R * 0.035, 0.5 + rnd() * 1.1, 0.5 + rnd() * 0.4, "#ffe7bd"); }
  const start = bar ? R * 0.34 : R * 0.12;
  for (let arm = 0; arm < armCount; arm++) for (let i = 0; i < 1100; i++) {
    const t = Math.pow(rnd(), 0.8), r = start + t * (R - start), ang = off + (arm * 2 * Math.PI) / armCount + t * twist * 1.7;
    const spread = (0.022 + t * 0.045) * R, x = Math.cos(ang) * r + gauss() * spread, y = Math.sin(ang) * r + gauss() * spread, hue = rnd();
    add(x, y, 0.45 + rnd() * (1.5 - t * 0.6), (0.95 - t * 0.45) * (0.6 + rnd() * 0.4), hue < 0.55 ? tint : hue < 0.85 ? "#cfe4ff" : hue < 0.95 ? "#ff9fd0" : "#fff3d6", true);
  }
  for (let i = 0; i < 160; i++) { const t = rnd() * 6.28, r = R * (0.5 + rnd() * 0.6); add(Math.cos(t) * r, Math.sin(t) * r, 0.4 + rnd() * 0.6, 0.25 + rnd() * 0.25, "#cfe4ff"); } // faint halo
  return out;
}

/** The galaxy painted once on a canvas; after that the browser only turns a finished picture, which stays smooth. */
function Disc({ id, tint, px }: { id: string; tint: string; px: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!.getContext("2d")!, half = px / 2, R = half / 1.25, k = R / 200;
    c.clearRect(0, 0, px, px); // the effect runs twice in dev
    c.save(); c.translate(half, half); c.globalCompositeOperation = "lighter";
    const glow = (x: number, y: number, r: number, color: string, o: number) => {
      const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, color); g.addColorStop(1, color + "00");
      c.globalAlpha = o; c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r);
    };
    glow(0, 0, R, tint, 0.28);
    const all = make(id, R, tint, k);
    all.forEach((s, i) => { if (s.arm && i % 5 === 0) glow(s.x, s.y, R * 0.11, tint, 0.07); }); // gas along the arms
    for (const s of all) { c.globalAlpha = s.o; c.fillStyle = s.c; c.beginPath(); c.arc(s.x, s.y, s.r, 0, 7); c.fill(); }
    glow(0, 0, R * 0.34, "#ffe2b0", 0.6); glow(0, 0, R * 0.13, "#ffffff", 0.95);
    c.restore();
  }, [id, tint, px]);
  return <canvas ref={ref} width={px} height={px} aria-hidden="true" />;
}

const FLY = 950, EASE = "cubic-bezier(.65, 0, .25, 1)", ZOOM = 5;

/** Every study book is a galaxy. Zoom in (wheel up, pinch out, or click) to land among its planets; zoom out to see them all again. */
export default function Universe({ galaxies, refresh }: { galaxies: Galaxy[]; refresh: () => void }) {
  const [id, setId] = useState<string>(), [at, setAt] = useState<"sky" | "in" | "planets" | "out">("sky"), [hover, setHover] = useState<string>();
  const sky = useRef<HTMLDivElement>(null), planets = useRef<HTMLDivElement>(null), g = galaxies.find(x => x.id === id), moving = at === "in" || at === "out";
  const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const enter = (to: string) => { if (at !== "sky") return; setId(to); setAt(still() ? "planets" : "in"); };
  const leave = () => { if (at === "planets") setAt(still() ? "sky" : "out"); };
  const wait = () => {}; // swallow the rest of the wheel gesture while flying
  const stage = useZoom({ onIn: moving ? wait : at === "sky" && hover ? () => enter(hover) : undefined, onOut: moving ? wait : at === "planets" ? leave : undefined });

  // The flight: sky and planets move along one path at one scale (the sky is always ZOOM times the planets),
  // so the galaxy you picked opens up into its planets. Transform and opacity only, so the GPU does the work.
  useLayoutEffect(() => {
    const a = sky.current, b = planets.current, box = stage.current, disc = a?.querySelector<HTMLElement>("[data-picked] .uv-disc");
    if (!moving || !a || !b || !box) return;
    const A = a.getBoundingClientRect(), B = b.getBoundingClientRect(), D = (disc ?? a).getBoundingClientRect(), space = b.querySelector(".km-space")?.getBoundingClientRect() ?? B;
    const gx = D.left + D.width / 2, gy = D.top + D.height / 2, cx = space.left + space.width / 2, cy = space.top + space.height / 2;
    a.style.transformOrigin = `${gx - A.left}px ${gy - A.top}px`; b.style.transformOrigin = `${cx - B.left}px ${cy - B.top}px`;
    const opts: KeyframeAnimationOptions = { duration: FLY, easing: EASE, fill: "both", direction: at === "in" ? "normal" : "reverse" };
    const runs = [
      a.animate([{ transform: "none" }, { transform: `translate(${cx - gx}px, ${cy - gy}px) scale(${ZOOM})` }], opts),
      b.animate([{ transform: `translate(${gx - cx}px, ${gy - cy}px) scale(${1 / ZOOM})` }, { transform: "none" }], opts),
      a.animate([{ opacity: 1 }, { opacity: 1, offset: 0.25 }, { opacity: 0, offset: 0.75 }, { opacity: 0 }], opts),
      b.animate([{ opacity: 0 }, { opacity: 0, offset: 0.2 }, { opacity: 1, offset: 0.7 }, { opacity: 1 }], opts),
      box.animate([{ height: A.height + 30 + "px" }, { height: B.height + 30 + "px" }], opts), // what is below glides instead of jumping
    ];
    runs[0].onfinish = () => setAt(at === "in" ? "planets" : "sky");
    return () => runs.forEach(r => r.cancel());
  }, [at]);

  const cols = Math.ceil(Math.sqrt(galaxies.length * 1.8)), rows = Math.ceil(galaxies.length / cols), R = Math.min(W / cols, H / rows) * 0.4;
  return (
    <section className={"km uv" + (moving ? " moving" : "")} aria-label={tr("Your study galaxies")} ref={stage}>
      {at !== "planets" && (
        <div className="uv-sky" ref={sky} inert={moving}>
          <div className="km-head"><h4><Network /> <span>{tr("Your universe")}</span></h4><small className="uv-hint">{tr("Hover a galaxy and scroll up, or tap it, to fly in")}</small></div>
          <div className="uv-map" style={{ aspectRatio: `${W} / ${H}` }}>
            {galaxies.map((x, i) => {
              const list = lectures(x.book, readMarks(localStorage)), studied = list.filter(l => l.studied).length, pct = percent(studied, list.length), c = COLORS[i % COLORS.length];
              return (
                <button key={x.id} className="uv-galaxy" data-picked={x.id === id || undefined} aria-label={trf("{b}: {s} of {n} lectures studied", { b: x.name, s: studied, n: list.length })}
                  style={{ left: `${(((i % cols) + 0.5) / cols) * 100}%`, top: `${((Math.floor(i / cols) + 0.45) / rows) * 100}%`, width: `${((R * 2.5) / W) * 100}%` }}
                  onPointerEnter={() => setHover(x.id)} onPointerLeave={() => setHover(undefined)} onClick={() => enter(x.id)}>
                  <span className="uv-disc" style={{ transform: `rotate(${tilt(x.id)}deg) scaleY(.58)` }}><Disc id={x.id} tint={c} px={Math.round(R * 5)} /></span>
                  <span className="uv-label"><span className="uv-name" data-own>{x.name}</span><small>{tr(x.subject)} · {trf("{s} of {n} studied", { s: studied, n: list.length })} · {pct}%</small><i><b style={{ width: pct + "%", background: c }} /></i></span>
                </button>
              );
            })}
          </div>
        </div>
      )}
      {at !== "sky" && g && (
        <div className="uv-inside" ref={planets} inert={moving}>
          <button className="uv-back" onClick={leave}><ArrowLeft /> {tr("All galaxies")}</button>
          <KnowledgeMap book={g.book} list={lectures(g.book, readMarks(localStorage))} plans={readPlans()} changed={refresh} />
        </div>
      )}
    </section>
  );
}
