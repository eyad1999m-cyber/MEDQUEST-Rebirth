// Writing and highlighting on the board by hand, the way the book reader does it. Points and widths are shares of the board's width.
import { useEffect, useRef, useState } from "react";
import { ruled, smoothing, steady, type Pt } from "../tutor/inkPath";
import { grain, markerEl, strokeEl } from "../tutor/strokes";

/** style: a pen type or highlighter type of the book reader. */
export type Stroke = { tool: "pen" | "marker"; color: string; width: number; points: Pt[]; style?: string; opacity?: number };
export type Tool = "pen" | "marker" | "erase";
export type Rub = { partial: boolean; size: number };
const px = (pts: Pt[], k: number) => pts.map(([x, y]): Pt => [x * k, y * k]);

/** The two ink layers as pictures on the canvas: the SVG is drawn as it is on screen, so every pen type comes out the same. */
export async function paintInk(g: CanvasRenderingContext2D, layers: SVGSVGElement[], width: number, height: number) {
  for (const layer of layers) {
    const svg = layer.cloneNode(true) as SVGSVGElement;
    // what the page's style sheet gives these paths has to be written on the copy itself
    for (const [k, v] of Object.entries({ width, height, fill: "none", "stroke-linecap": "round", "stroke-linejoin": "round" })) svg.setAttribute(k, String(v));
    svg.removeAttribute("class");
    svg.insertAdjacentHTML("afterbegin", `<defs><path id="ink-grain" d="${grain}"/></defs>`);
    const img = new Image();
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(svg));
    await img.decode();
    g.save();
    if (layer.classList.contains("marks")) g.globalCompositeOperation = "multiply";
    g.drawImage(img, 0, 0, width, height);
    g.restore();
  }
}

/** A highlighter line that runs almost level comes out level, as on the book. */
function level(pts: Pt[], width: number): Pt[] {
  const a = pts[0], b = pts[pts.length - 1], ys = pts.map(p => p[1]);
  if (Math.abs(b[0] - a[0]) > 2 * width && Math.max(...ys) - Math.min(...ys) < width * 1.3) { const y = ys.reduce((s, v) => s + v, 0) / ys.length; return [[a[0], y], [b[0], y]]; }
  return pts;
}

export function InkLayer({ strokes, page, tool, pen, rubber, smooth, change }: { strokes: Stroke[]; page: number; tool: Tool | ""; pen: Pick<Stroke, "color" | "width" | "style" | "opacity">; rubber: Rub; smooth: number; change: (s: Stroke[]) => void }) {
  const svg = useRef<SVGSVGElement>(null), line = useRef<Stroke | null>(null), hand = useRef<number | null>(null), stylus = useRef(false), now = useRef(strokes), before = useRef(strokes);
  const [live, setLive] = useState<Stroke | null>(null), [pens, setPens] = useState(false); // a stylus was seen: fingers move the page
  now.current = strokes;
  // A stylus must not scroll the page, and Safari must not wait to see whether a short stroke was a tap.
  useEffect(() => {
    const el = svg.current!, kinds = ["touchstart", "touchmove", "touchend"] as const;
    const hold = (e: TouchEvent) => {
      // a second finger means zoom, not a line
      if (e.touches.length > 1 && !stylus.current) { hand.current = null; line.current = null; setLive(null); return; }
      if (e.cancelable && (hand.current !== null || [...e.changedTouches].some(t => (t as Touch & { touchType?: string }).touchType === "stylus"))) e.preventDefault();
    };
    kinds.forEach(k => el.addEventListener(k, hold, { passive: false }));
    return () => kinds.forEach(k => el.removeEventListener(k, hold));
  }, []);
  const spot = (e: { clientX: number; clientY: number }): Pt => { const r = svg.current!.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.width]; };
  /** Whole removes every stroke the eraser touches; partial cuts out only the points under it. */
  function rub([x, y]: Pt) {
    let hit = false;
    const left = now.current.flatMap(s => {
      const r = s.width / 2 + rubber.size;
      const touches = s.points.some((p, i) => {
        const a = s.points[Math.max(0, i - 1)], dx = p[0] - a[0], dy = p[1] - a[1], len = dx * dx + dy * dy, t = len ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / len)) : 0;
        return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy) < r;
      });
      if (!touches) return [s];
      hit = true;
      if (!rubber.partial || s.points.length < 3) return [];
      const pieces: Pt[][] = [[]];
      for (const q of s.points) if (Math.hypot(q[0] - x, q[1] - y) < r) pieces.push([]); else pieces.at(-1)!.push(q);
      return pieces.filter(p => p.length > 1).map(points => ({ ...s, points }));
    });
    if (hit) { now.current = left; change(left); }
  }
  function down(e: React.PointerEvent) {
    e.stopPropagation();
    if (e.pointerType === "pen") { stylus.current = true; setPens(true); }
    else if (e.button > 0 || (e.pointerType === "touch" && stylus.current)) return; // once a stylus is here, the hand never draws
    if (hand.current !== null && e.pointerType !== "pen") return;
    hand.current = e.pointerId;
    svg.current!.setPointerCapture(e.pointerId);
    const q = spot(e);
    before.current = now.current;
    if (tool === "erase") return rub(q);
    line.current = { tool: tool as "pen" | "marker", ...pen, points: [q] };
    setLive(line.current);
  }
  function move(e: React.PointerEvent) {
    if (hand.current !== e.pointerId) return;
    if (tool === "erase") return rub(spot(e));
    const l = line.current; if (!l) return;
    const seen = e.nativeEvent.getCoalescedEvents?.() ?? [];
    for (const c of seen.length ? seen : [e.nativeEvent]) l.points.push(spot(c));
    setLive({ ...l });
  }
  function up(e: React.PointerEvent) {
    if (hand.current !== e.pointerId) return;
    hand.current = null;
    const l = line.current; line.current = null; setLive(null);
    if (!l) return;
    const r = svg.current!.getBoundingClientRect();
    const pts = l.points.length === 1 ? [l.points[0], l.points[0]] : l.tool === "marker" ? level(l.points, l.width) : ruled(l.points, r.width, r.width) || steady(l.points, smoothing[smooth][1] / r.width, 1);
    change([...now.current, { ...l, points: pts }]);
  }
  const path = (s: Stroke, i: number) => s.tool === "marker" ? markerEl("ig" + i, px(s.points, 1000), s.color, s.width * 1000, s.style, s.opacity ?? 0.5)
    : strokeEl("ig" + i, px(s.points, 1000), s.color, s.width * 1000, s.style, s.opacity);
  const all = live ? [...strokes, live] : strokes, box = `0 0 1000 ${1000 * page}`;
  return <>
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true"><defs><path id="ink-grain" d={grain} /></defs></svg>
    {/* two layers: only a whole layer can multiply with the picture, so its print stays black under the highlighter */}
    <svg className="ig-ink marks" viewBox={box}>{all.map((s, i) => s.tool === "marker" && path(s, i))}</svg>
    <svg ref={svg} className={"ig-ink" + (tool ? " on" + (pens ? " pens" : "") : "")} viewBox={box} onPointerDown={tool ? down : undefined} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      {all.map((s, i) => s.tool === "pen" && path(s, i))}
    </svg>
  </>;
}
