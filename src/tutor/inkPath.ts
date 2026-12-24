// The shape of a pen stroke: steadying the hand, and the outline of pens whose width changes.
export type Pt = [number, number];

/** The hand-writing helpers: how far around each point the hand's shake is averaged out, in screen pixels. */
export const smoothing = [
  ["Basic", 0, "Exactly as you write"],
  ["Soft", 7, "Light: small notes"],
  ["Silky", 15, "Medium: everyday writing"],
  ["Fluid", 28, "Strong: big letters and drawings"],
] as const;

function average(pts: Pt[], at: number[], r: number): Pt[] {
  const end = at[at.length - 1];
  let from = 0;
  return pts.map((p, i) => {
    const reach = Math.min(r, at[i], end - at[i]); // smaller near the ends, so the stroke starts and stops where the pen did
    if (reach <= 0) return p;
    while (at[from] < at[i] - r) from++;
    let x = 0, y = 0, sum = 0;
    for (let j = from; j < pts.length && at[j] <= at[i] + reach; j++) {
      const near = 1 - Math.abs(at[j] - at[i]) / reach;
      if (near <= 0) continue;
      const w = near * ((at[Math.min(j + 1, pts.length - 1)] - at[Math.max(j - 1, 0)]) / 2); // a slow spot has many points; it must not pull the line
      x += pts[j][0] * w; y += pts[j][1] * w; sum += w;
    }
    return sum ? [x / sum, y / sum] : p;
  });
}

/** Takes the shake out of a stroke without lagging behind the finger or shrinking the letters. `r` in shares of the page width, `k` = page height / width. */
export function steady(raw: Pt[], r: number, k: number): Pt[] {
  if (!r || raw.length < 3) return raw;
  const pts = raw.map(([x, y]): Pt => [x, y * k]), at = [0];
  for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const once = average(pts, at, r), twice = average(once, at, r);
  return once.map(([x, y], i) => [Math.round((2 * x - twice[i][0]) * 1e4) / 1e4, Math.round(((2 * y - twice[i][1]) / k) * 1e4) / 1e4]); // adding back what the second pass took keeps loops their size
}

const n = (v: number) => Math.round(v * 100) / 100;
const mid = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

/** Curves through the points instead of straight pieces with corners. */
function curve(pts: Pt[], start: "M" | "L") {
  let d = `${start}${n(pts[0][0])} ${n(pts[0][1])}`;
  for (let i = 1; i < pts.length - 1; i++) { const m = mid(pts[i], pts[i + 1]); d += `Q${n(pts[i][0])} ${n(pts[i][1])} ${n(m[0])} ${n(m[1])}`; }
  const z = pts[pts.length - 1];
  return `${d}L${n(z[0])} ${n(z[1])}`;
}
export const curvePath = (pts: Pt[]) => curve(pts, "M");

/** The outline of a stroke whose width changes along the way. ball: thinner where the hand is fast and at both ends. felt: a slanted flat nib, wide one way and narrow the other. */
export function nibPath(pts: Pt[], width: number, nib: "ball" | "felt"): string {
  const p = pts.filter((q, i) => !i || Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1]) > 0.3), last = p.length - 1;
  if (last < 2) return "";
  const step = p.map((q, i) => (i ? Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0)), long = step.reduce((a, b) => a + b, 0), usual = long / last;
  let run = 0;
  const size = p.map((_, i) => {
    run += step[i];
    if (nib === "felt") { const a = p[Math.max(0, i - 1)], b = p[Math.min(last, i + 1)]; return 0.72 + 0.6 * Math.abs(Math.sin(Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 4)); }
    const end = Math.min(1, 0.45 + Math.min(run, long - run) / Math.max(1, Math.min(width * 3, long / 3)));
    return end * Math.max(0.72, Math.min(1.2, 1.3 - 0.3 * ((step[i] || usual) / usual)));
  });
  const left: Pt[] = [], right: Pt[] = [];
  p.forEach((q, i) => {
    const near = size.slice(Math.max(0, i - 3), i + 4), half = (width / 2) * (near.reduce((a, b) => a + b, 0) / near.length); // no sudden steps in width
    const a = p[Math.max(0, i - 1)], b = p[Math.min(last, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (-(b[1] - a[1]) / l) * half, dy = ((b[0] - a[0]) / l) * half;
    left.push([q[0] + dx, q[1] + dy]); right.push([q[0] - dx, q[1] - dy]);
  });
  return `${curve(left, "M")}${curve(right.reverse(), "L")}Z`;
}

export const shapes = [["line", "Line"], ["arrow", "Arrow"], ["rect", "Rectangle"], ["oval", "Circle"], ["triangle", "Triangle"]] as const;
/** The outline of a shape dragged from a to b, in the same units as a and b (which must be equally long both ways). */
export function shapePoints(kind: string, a: Pt, b: Pt): Pt[] {
  const [x0, y0] = a, [x1, y1] = b;
  if (kind === "rect") return [a, [x1, y0], b, [x0, y1], a];
  if (kind === "triangle") return [[(x0 + x1) / 2, y0], b, [x0, y1], [(x0 + x1) / 2, y0]];
  if (kind === "oval") return Array.from({ length: 49 }, (_, i): Pt => [(x0 + x1) / 2 + ((x1 - x0) / 2) * Math.cos((i * Math.PI) / 24), (y0 + y1) / 2 + ((y1 - y0) / 2) * Math.sin((i * Math.PI) / 24)]);
  if (kind !== "arrow") return [a, b];
  const back = Math.atan2(y0 - y1, x0 - x1), long = Math.min(Math.hypot(x1 - x0, y1 - y0) * 0.35, 0.035), tip = (turn: number): Pt => [x1 + long * Math.cos(back + turn), y1 + long * Math.sin(back + turn)];
  return [a, b, tip(0.5), b, tip(-0.5)];
}
export function inside([x, y]: Pt, loop: Pt[]) {
  let on = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const [xi, yi] = loop[i], [xj, yj] = loop[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) on = !on;
  }
  return on;
}
