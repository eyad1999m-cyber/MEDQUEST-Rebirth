// Writing and highlighting on the board by hand, the way the book reader does it. Points and widths are shares of the board's width.
import { useEffect, useRef, useState } from "react";
import { curvePath, ruled, steady, type Pt } from "../tutor/inkPath";

export type Stroke = { tool: "pen" | "marker"; color: string; width: number; points: Pt[] };
export type Tool = "pen" | "marker" | "erase";
export const MARKER_ALPHA = 0.5;
const px = (pts: Pt[], k: number) => pts.map(([x, y]): Pt => [x * k, y * k]);

export function paintStroke(g: CanvasRenderingContext2D, s: Stroke, width: number) {
  g.save();
  if (s.tool === "marker") { g.globalCompositeOperation = "multiply"; g.globalAlpha = MARKER_ALPHA; }
  g.strokeStyle = s.color;
  g.lineWidth = s.width * width;
  g.lineCap = s.tool === "marker" ? "butt" : "round";
  g.lineJoin = "round";
  g.stroke(new Path2D(curvePath(px(s.points, width))));
  g.restore();
}

/** A highlighter line that runs almost level comes out level, as on the book. */
function level(pts: Pt[], width: number): Pt[] {
  const a = pts[0], b = pts[pts.length - 1], ys = pts.map(p => p[1]);
  if (Math.abs(b[0] - a[0]) > 2 * width && Math.max(...ys) - Math.min(...ys) < width * 1.3) { const y = ys.reduce((s, v) => s + v, 0) / ys.length; return [[a[0], y], [b[0], y]]; }
  return pts;
}

export function InkLayer({ strokes, page, tool, pen, change }: { strokes: Stroke[]; page: number; tool: Tool | ""; pen: { color: string; width: number }; change: (s: Stroke[]) => void }) {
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
  function rub([x, y]: Pt) {
    const left = now.current.filter(s => !s.points.some((p, i) => {
      const a = s.points[Math.max(0, i - 1)], dx = p[0] - a[0], dy = p[1] - a[1], len = dx * dx + dy * dy, t = len ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / len)) : 0;
      return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy) < s.width / 2 + 0.01;
    }));
    if (left.length !== now.current.length) { now.current = left; change(left); }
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
    const pts = l.points.length === 1 ? [l.points[0], l.points[0]] : l.tool === "marker" ? level(l.points, l.width) : ruled(l.points, r.width, r.width) || steady(l.points, 7 / r.width, 1);
    change([...now.current, { ...l, points: pts }]);
  }
  const path = (s: Stroke, i: number) => <path key={i} d={curvePath(px(s.points, 1000))} stroke={s.color} strokeWidth={s.width * 1000}
    fill="none" strokeLinecap={s.tool === "marker" ? "butt" : "round"} strokeLinejoin="round" opacity={s.tool === "marker" ? MARKER_ALPHA : 1} />;
  const all = live ? [...strokes, live] : strokes, box = `0 0 1000 ${1000 * page}`;
  return <>
    {/* two layers: only a whole layer can multiply with the picture, so its print stays black under the highlighter */}
    <svg className="ig-ink marks" viewBox={box}>{all.map((s, i) => s.tool === "marker" && path(s, i))}</svg>
    <svg ref={svg} className={"ig-ink" + (tool ? " on" + (pens ? " pens" : "") : "")} viewBox={box} onPointerDown={tool ? down : undefined} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      {all.map((s, i) => s.tool === "pen" && path(s, i))}
    </svg>
  </>;
}
