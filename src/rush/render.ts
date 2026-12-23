import type { Art } from "./assets";
import type { Character } from "../sprites/engine";
import { Session, slowDown, trackRules } from "./session";
export function render(
  el: HTMLCanvasElement,
  a: Art,
  g: Session,
  gender: Character,
  reduced: boolean,
  debug = false,
) {
  const d = Math.min(2, devicePixelRatio),
    w = Math.round(el.clientWidth * d),
    h = Math.round(el.clientHeight * d);
  if (!w || !h) return;
  if (el.width !== w || el.height !== h) {
    el.width = w;
    el.height = h;
  }
  const c = el.getContext("2d")!;
  const cx = w / 2,
    H = h * 0.36,
    base = h * 0.88,
    L = Math.min(w * 0.29, h * 0.39),
    size = Math.min(h * 0.34, L * 0.98);
  const Y = (p: number) => H + (base - H) * p,
    X = (lane: number, p: number) => cx + lane * L * p;
  const project = (delta: number) => 1 / (1 + 4.8 * delta);
  function sprite(
    key: string,
    x: number,
    y: number,
    width: number,
    height?: number,
  ) {
    const im = a.images[key];
    const hh = height ?? (width * im.height) / im.width;
    c.drawImage(
      im,
      Math.round(x - width / 2),
      Math.round(y - hh),
      Math.round(width),
      Math.round(hh),
    );
    if (debug) {
      c.strokeStyle = "lime";
      c.strokeRect(x - width / 2, y - hh, width, hh);
    }
  }
  function shadow(x: number, y: number, r: number) {
    c.fillStyle = "rgba(9,12,43,.43)";
    c.beginPath();
    c.ellipse(x, y, r, r * 0.19, 0, 0, 7);
    c.fill();
  }
  function tile(
    l: number,
    r: number,
    t: number,
    b: number,
    color: string | CanvasGradient,
  ) {
    c.beginPath();
    c.moveTo(X(l, t), Y(t));
    c.lineTo(X(r, t), Y(t));
    c.lineTo(X(r, b), Y(b));
    c.lineTo(X(l, b), Y(b));
    c.closePath();
    c.fillStyle = color;
    c.fill();
  }
  c.imageSmoothingEnabled = false;
  const room = a.images.room,
    bw = Math.max(w, h * 1.25);
  c.drawImage(room, (w - bw) / 2, 0, bw, h * 0.78);
  const wood = c.createLinearGradient(0, H, 0, h);
  wood.addColorStop(0, "#754553");
  wood.addColorStop(0.48, "#bc7559");
  wood.addColorStop(1, "#723f40");
  c.fillStyle = wood;
  c.fillRect(0, Y(0.14), w, h);
  for (let i = -35; i <= 35; i++)
    tile(i * 0.42, i * 0.42 + 0.012, 0.14, 1.3, "#452a4055");
  const floor = c.createLinearGradient(0, H, 0, h);
  floor.addColorStop(0, "#335683");
  floor.addColorStop(0.5, "#737da9");
  floor.addColorStop(1, "#454c79");
  tile(-1.57, 1.57, 0.14, 1.3, "#1b2344");
  tile(-1.5, 1.5, 0.14, 1.3, floor);
  const scroll = g.distance / 42;
  for (let i = 0; i < 20; i++) {
    const p = project(i * 0.07 - (scroll % 0.07));
    if (p > 0.14 && p < 1.3) tile(-1.5, 1.5, p, p + 0.005 * p, "#23305c80");
  }
  for (const lane of [-1.5, -0.5, 0.5, 1.5]) {
    tile(lane - 0.045, lane + 0.045, 0.14, 1.3, "#42bbfa66");
    tile(lane - 0.012, lane + 0.012, 0.14, 1.3, "#b0f6ff");
  }
  const far = 0.16;
  c.strokeStyle = "#4ce6ff";
  c.lineWidth = 4 * d;
  c.shadowColor = "#16baff";
  c.shadowBlur = 12 * d;
  c.strokeRect(X(-1.55, far), Y(far) - L * 0.28, L * 3.1 * far, L * 0.28);
  c.shadowBlur = 0;
  sprite("gate", cx, Y(far) - L * 0.21, L * 0.14);
  for (let i = 6; i >= 0; i--) {
    const delta = i * 0.185 - (scroll % 0.185);
    if (delta < -0.065) continue;
    const p = project(delta);
    for (const side of [-1, 1]) {
      const k = ["books", "anatomy", "plant", "scope"][
        (i + Math.floor(scroll / 0.185) + (side > 0 ? 1 : 0)) % 4
      ];
      const x = X(side * 2.42, p),
        y = Y(p),
        r = L * p * (k === "books" ? 1.68 : 1.32);
      shadow(x, y, r * 0.5);
      sprite(k, x, y, r);
    }
  }
  type ObjectSprite = { z: number; draw: () => void };
  const objects: ObjectSprite[] = [];
  for (const row of g.normals) {
    const delta = row.at - g.z;
    if (delta < -0.105) continue;
    const p = project(delta);
    for (const lane of row.lanes)
      objects.push({
        z: row.at,
        draw: () => {
          const x = X(lane, p),
            y = Y(p),
            width = L * p * 0.88;
          shadow(x, y, width * 0.48);
          sprite(row.kind, x, y, width, Math.min(width, size * p * 0.72));
        },
      });
  }
  for (const [i, kind] of g.gate.lanes.entries()) {
    const p = project(g.gate.at - g.z);
    if (p <= 0 || p > 2.1) continue;
    objects.push({
      z: g.gate.at,
      draw: () => {
        const high = kind === "desk" || kind === "bar",
          x = X(i - 1, p),
          y = Y(p),
          width = L * p * 0.97;
        const height = size * p * (high ? 1.08 : 0.34);
        shadow(x, y, width * 0.49);
        sprite(kind === "barrier" ? "traffic" : kind, x, y, width, height);
        if (g.laneMode && g.phase === "running" && g.z >= trackRules.laneQuestionAt) {
          // Answer sign over the lane: a glowing board with the choice text, wrapped to two lines.
          const q = g.deck[g.index], text = q?.choices[g.laneChoices[i]] ?? "", sw = width * 0.92, top = y - height - p * 8 - size * p * 0.42,
            mine = g.lane === i - 1, font = Math.max(10 * d, Math.min(18 * d, sw / 9));
          c.save();
          c.font = `700 ${font}px sans-serif`;
          const words = text.split(" "), lines = [""];
          for (const word of words) { const t = lines.at(-1) ? `${lines.at(-1)} ${word}` : word; if (c.measureText(t).width > sw - 12 * d && lines.at(-1)) lines.push(word); else lines[lines.length - 1] = t; }
          const shown = lines.slice(0, 3), bh = shown.length * font * 1.2 + 14 * d;
          c.shadowColor = mine ? "#29dfec" : "#000";
          c.shadowBlur = (mine ? 18 : 8) * d;
          c.fillStyle = mine ? "rgba(8,40,60,.94)" : "rgba(10,16,34,.9)";
          c.strokeStyle = mine ? "#7ff4ff" : "rgba(160,200,255,.5)";
          c.lineWidth = (mine ? 3 : 1.5) * d;
          c.beginPath();
          c.roundRect(x - sw / 2, top - bh, sw, bh, 10 * d);
          c.fill();
          c.stroke();
          c.shadowBlur = 0;
          c.fillStyle = "#fff";
          c.textAlign = "center";
          c.textBaseline = "middle";
          shown.forEach((l, k) => c.fillText(l, x, top - bh + 7 * d + font * 0.6 + k * font * 1.2));
          c.restore();
        } else if (g.z < 0.94) sprite("gate", x, y - height - p * 5, width * 0.27);
      },
    });
  }
  for (const item of g.items) {
    if (item.used) continue;
    objects.push({
      z: item.at,
      draw: () => {
        const p = project(item.at - g.z),
          x = X(item.x, p),
          y = Y(p),
          r = L * p * 0.29;
        const bob = reduced ? 0 : 0.14 * Math.sin(4 * g.clock + item.at * 38);
        shadow(x, y, r * 0.48);
        c.save();
        if (item.kind === "xp" && !reduced) {
          c.shadowColor = "#2bcfff";
          c.shadowBlur = 9 * d;
        }
        const spin =
          reduced || item.kind !== "coin"
            ? 1
            : 0.24 + 0.76 * Math.abs(Math.cos(4 * g.clock + item.at * 12));
        sprite(item.kind, x, y - r * (0.5 + bob), r * spin, r);
        c.restore();
      },
    });
  }
  objects.sort((a, b) => b.z - a.z);
  for (const o of objects) if (o.z >= g.z) o.draw();
  const clip = a.actors[gender][g.pose],
    t = g.anim;
  const index = Math.floor(t * clip.fps),
    n = clip.frames.length;
  const f =
    clip.frames[
      g.pose === "Rear Run" || g.pose === "Rear Idle"
        ? index % n
        : Math.min(n - 1, index)
    ];
  const s = size / clip.height,
    x = X(g.x, 1),
    jump =
      g.pose === "Rear Jump"
        ? Math.sin(Math.PI * Math.min(1, t / 1.06)) * size * 0.88
        : 0;
  shadow(x, base, size * 0.28);
  // Speed trail (owner art, head on the right): streams back under a boosted runner, and sideways on a lane change.
  const dodge = g.pose.includes("Dodge") ? Math.sin(Math.PI * Math.min(1, t / 0.32)) : 0;
  if (!reduced && (g.boost > 0 || dodge > 0)) {
    const im = a.images.trail;
    c.save();
    c.globalCompositeOperation = "lighter";
    const streak = (tx: number, ty: number, angle: number, len: number, thick: number, alpha: number) => {
      c.save();
      c.globalAlpha = alpha;
      c.translate(tx, ty);
      c.rotate(angle);
      c.drawImage(im, -len, -thick / 2, len, thick);
      c.restore();
    };
    if (g.boost > 0) {
      const flicker = Math.sin(performance.now() / 55), fade = Math.min(1, g.boost / 0.6);
      streak(x, base - jump - size * 0.55, -Math.PI / 2, size * (1.05 + 0.1 * flicker), size * 0.6, 0.85 * fade);
      for (const side of [-1, 1])
        streak(x + side * size * 0.32, base - jump - size * 0.28, -Math.PI / 2, size * (0.6 - 0.1 * flicker), size * 0.2, 0.6 * fade);
    }
    if (dodge > 0) streak(x, base - size * 0.45, g.pose.includes("Left") ? Math.PI : 0, size * 1.1, size * 0.42, 0.8 * dodge);
    c.restore();
  }
  c.save();
  c.translate(Math.round(x), Math.round(base - jump));
  if (g.pose.includes("Dodge"))
    c.rotate(
      (g.pose.includes("Left") ? -0.18 : 0.18) *
        Math.sin(Math.PI * Math.min(1, t / 0.32)),
    );
  if (g.pose === "Victory" && !reduced)
    c.translate(0, -Math.abs(Math.sin(t * 6)) * size * 0.12);
  c.drawImage(
    clip.image,
    f.x,
    f.y,
    clip.width,
    clip.height,
    Math.round((f.offset.x - clip.anchor.x) * s),
    Math.round((f.offset.y - clip.anchor.y) * s),
    Math.round(clip.width * s),
    Math.round(size),
  );
  if (g.shield) {
    // Shield bubble (owner art): breathes, with a soft glow and a slow rock.
    const t = performance.now() / 1000, pulse = reduced ? 0 : Math.sin(t * 4), bw = size * 1.04 * (1 + 0.03 * pulse);
    c.save();
    c.translate(0, -size * 0.46);
    c.rotate(reduced ? 0 : Math.sin(t * 1.3) * 0.12);
    c.shadowColor = "#47deff";
    c.shadowBlur = (12 + 8 * pulse) * d;
    c.globalAlpha = 0.72 + 0.1 * pulse;
    c.drawImage(a.images.bubble, -bw / 2, -bw * 0.55, bw, bw * 1.1);
    c.restore();
  }
  if (debug) {
    c.strokeStyle = "lime";
    c.strokeRect(-L * 0.34, -size * 0.8, L * 0.68, size * 0.8);
  }
  c.restore();
  for (const o of objects) if (o.z < g.z) o.draw();
  // Slow motion before a question gate: the edges darken and the scene cools as time slows.
  const slow = slowDown(g.laneMode, g.z).t;
  if (g.phase === "running" && slow > 0) {
    const t = slow,
      v = c.createRadialGradient(cx, h * 0.62, h * 0.12, cx, h * 0.62, Math.max(w, h) * 0.62);
    v.addColorStop(0, "rgba(10,30,60,0)");
    v.addColorStop(1, `rgba(4,10,30,${0.85 * t})`);
    c.fillStyle = v;
    c.fillRect(0, 0, w, h);
    c.fillStyle = `rgba(60,140,255,${0.16 * t})`;
    c.fillRect(0, 0, w, h);
  }
  if (reduced) return;
  for (const event of g.events) {
    const u = (g.clock - event.time) / (event.name === "victory" ? 1.6 : 0.65),
      name = event.name;
    if (u >= 1) continue;
    const color = ["hit", "wrong", "defeat"].includes(name)
      ? "#ff7385"
      : name === "coin"
        ? "#ffdb58"
        : name === "correct"
          ? "#5effb4"
          : "#91edff";
    c.globalAlpha = 1 - u;
    if (["correct", "hit", "defeat", "break"].includes(name)) {
      c.strokeStyle = color;
      c.lineWidth = 14 * d;
      c.strokeRect(0, 0, w, h);
    }
    const ox = X(event.x, 1),
      oy = base - size * (["slide", "land", "jump"].includes(name) ? 0 : 0.45);
    for (let i = 0; i < (name === "victory" ? 100 : 18); i++) {
      const r =
        (name === "victory" ? h : size * 0.65) * u * (0.5 + (i % 6) * 0.14);
      c.fillStyle =
        name === "victory" ? ["#ffda61", "#58f0ff", "#de82ff"][i % 3] : color;
      c.fillRect(
        ox + Math.cos(i * 2.4) * r,
        oy + Math.sin(i * 2.4) * r + u * u * size * 0.32,
        4 * d,
        5 * d,
      );
    }
    if (name === "xp")
      sprite("xp-ring", ox, oy + size * 0.16, size * (0.32 + u * 0.85));
    if (name === "break") {
      const burst = size * (1.1 + u * 0.8);
      c.drawImage(a.images.bubble, ox - burst / 2, oy - burst / 2, burst, burst);
      const im = a.images.shield,
        m = Math.floor(im.width / 2);
      for (const sign of [-1, 1])
        c.drawImage(
          im,
          sign < 0 ? 0 : m,
          0,
          m,
          im.height,
          ox + sign * u * size * 0.52 + (sign < 0 ? -size * 0.19 : 0),
          oy - size * 0.22 + u * u * size * 0.35,
          size * 0.19,
          size * 0.4,
        );
    }
    if (["coin", "xp", "heart"].includes(name)) {
      const target = el.parentElement
          ?.querySelector('[data-token="' + name + '"]')
          ?.getBoundingClientRect(),
        box = el.getBoundingClientRect();
      if (target) {
        const tx = (target.left + target.width / 2 - box.left) * d,
          ty = (target.top + target.height / 2 - box.top) * d;
        sprite(
          name,
          ox + (tx - ox) * u,
          oy + (ty - oy) * u - 4 * u * (1 - u) * size * 0.5,
          L * 0.21 * (1 - 0.4 * u),
        );
      }
    }
    if (name === "combo") {
      c.font = "bold " + 24 * d + "px sans-serif";
      c.fillStyle = "gold";
      c.textAlign = "center";
      c.fillText(g.combo + "× COMBO", cx, h * 0.31 - u * 20 * d);
    }
    c.globalAlpha = 1;
  }
}
