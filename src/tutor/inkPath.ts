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

/** A long stroke that hardly leaves the straight line between its ends, made straight (and level when nearly level), else null. `w`, `h`: the page in screen pixels. */
export function ruled(pts: Pt[], w: number, h: number): Pt[] | null {
  const [ax, ay] = pts[0], [zx, zy] = pts[pts.length - 1], dx = (zx - ax) * w, dy = (zy - ay) * h, long = Math.hypot(dx, dy);
  if (long < 45 || pts.some(([x, y]) => Math.abs((x - ax) * w * dy - (y - ay) * h * dx) / long > Math.max(4, long * 0.035))) return null;
  const level = Math.abs(dy) < Math.abs(dx) * 0.08, a: Pt = [ax, level ? (ay + zy) / 2 : ay], z: Pt = [zx, level ? (ay + zy) / 2 : zy];
  return [a, [(a[0] + z[0]) / 2, (a[1] + z[1]) / 2], z]; // three points: the shaped nibs need them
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

/** How wide the line is under this much pressure, against the chosen width: a light touch about half, everyday writing about the chosen width, a hard press half as much again. `feel`: 0 no change with pressure, 1 the whole of it. A pencil laid on its side (tilt 0 to 1) also gets wider. */
export function pressed(force: number, feel: number, tilt = 0) {
  return Math.round((1 + (0.4 + 1.15 * Math.min(1, Math.max(0, force)) ** 0.7 - 1) * feel) * (1 + tilt * 1.6) * 100) / 100;
}

/** The outline of a stroke whose width changes along the way. ball: thinner where the hand is fast and at both ends. felt: a slanted flat nib, wide one way and narrow the other; fountain: the same, sharper. calligraphy: heavy going down, a hair going across, pointed ends. */
export function nibPath(pts: Pt[], width: number, nib: "ball" | "felt" | "fountain" | "calligraphy", press?: number[]): string {
  const kept = pts.map((_, i) => i).filter(i => !i || Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) > 0.3), p = kept.map(i => pts[i]), last = p.length - 1;
  if (last < 2) return "";
  const step = p.map((q, i) => (i ? Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0)), long = step.reduce((a, b) => a + b, 0), usual = long / last;
  let run = 0;
  const thick = (i: number) => {
    run += step[i];
    const a = p[Math.max(0, i - 1)], b = p[Math.min(last, i + 1)], turn = Math.atan2(b[1] - a[1], b[0] - a[0]), near = Math.min(run, long - run) / Math.max(1, Math.min(width * 3, long / 3));
    if (nib === "felt") return 0.72 + 0.6 * Math.abs(Math.sin(turn + Math.PI / 4));
    if (nib === "fountain") return 0.35 + 1.05 * Math.abs(Math.sin(turn + Math.PI / 4));
    if (nib === "calligraphy") return Math.min(1, 0.12 + near) * (0.4 + 1.1 * Math.max(0, Math.sin(turn)) + 0.35 * Math.max(0, -Math.sin(turn)));
    if (press) return Math.min(1, 0.6 + near); // the hand itself makes it thick and thin
    const end = Math.min(1, 0.45 + near);
    return end * Math.max(0.72, Math.min(1.2, 1.3 - 0.3 * ((step[i] || usual) / usual)));
  };
  const size = p.map((_, i) => thick(i) * (press?.[kept[i]] ?? 1));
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

/** The outline of the closed area around (x, y) on a small picture of the page (wall: 1 where a line is), or null when it leaks out to the edge. */
export function closedArea(wall: Uint8Array, w: number, h: number, x: number, y: number): Pt[] | null {
  const area = new Uint8Array(w * h), todo = [y * w + x];
  if (wall[todo[0]]) return null;
  area[todo[0]] = 1;
  for (let at = todo.pop(); at !== undefined; at = todo.pop()) {
    const cx = at % w, cy = (at - cx) / w;
    if (!cx || !cy || cx === w - 1 || cy === h - 1) return null;
    for (const next of [at - 1, at + 1, at - w, at + w]) if (!wall[next] && !area[next]) { area[next] = 1; todo.push(next); }
  }
  // Walk around it along the pixel borders, always with the area on the right hand.
  const first = area.indexOf(1), sx = first % w, sy = (first - sx) / w, turns: Pt[] = [[1, 0], [0, 1], [-1, 0], [0, -1]], out: Pt[] = [];
  const has = (px: number, py: number) => area[py * w + px] === 1;
  let px = sx, py = sy, d = 0;
  do {
    out.push([px, py]);
    px += turns[d][0]; py += turns[d][1];
    const right = d === 0 ? has(px, py) : d === 1 ? has(px - 1, py) : d === 2 ? has(px - 1, py - 1) : has(px, py - 1);
    const left = d === 0 ? has(px, py - 1) : d === 1 ? has(px, py) : d === 2 ? has(px - 1, py) : has(px - 1, py - 1);
    d = !right ? (d + 1) % 4 : left ? (d + 3) % 4 : d;
  } while (px !== sx || py !== sy);
  out.push([sx, sy]);
  return simpler(out, 0.8);
}
/** Drops the points a line does not need, staying within `off` of it. */
function simpler(pts: Pt[], off: number): Pt[] {
  const keep = new Uint8Array(pts.length), todo: Pt[] = [[0, pts.length - 1]];
  keep[0] = keep[pts.length - 1] = 1;
  for (let part = todo.pop(); part; part = todo.pop()) {
    const [a, b] = part, [ax, ay] = pts[a], dx = pts[b][0] - ax, dy = pts[b][1] - ay, long = dx * dx + dy * dy;
    let far = off, at = -1;
    for (let i = a + 1; i < b; i++) {
      const t = long ? Math.max(0, Math.min(1, ((pts[i][0] - ax) * dx + (pts[i][1] - ay) * dy) / long)) : 0, q = Math.hypot(pts[i][0] - ax - t * dx, pts[i][1] - ay - t * dy);
      if (q > far) { far = q; at = i; }
    }
    if (at > 0) { keep[at] = 1; todo.push([a, at], [at, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

/** A highlighter line along a line of text comes out straight; anything taller is left as drawn. k = page height / width. */
export function levelled(pts: Pt[], width: number, k: number): Pt[] | null {
  const a = pts[0], z = pts[pts.length - 1], ys = pts.map(p => p[1]), low = Math.min(...ys), high = Math.max(...ys);
  if (!a || Math.abs(z[0] - a[0]) <= 0.03 || (high - low) * k >= width * 1.3) return null;
  const y = Math.round((low + high) * 5000) / 10000;
  return [[a[0], y], [z[0], y]];
}
