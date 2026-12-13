// Puts the player's hairstyle on game sprites seen from behind. The sprites wear the classic hair, so every
// frame's hair is erased and the chosen back-of-head layer (scripts/avatar-back-hair.py) is drawn behind
// what is left, scaled so the classic hair in that layer would cover the frame's hair exactly.
import type { Style } from "./colors";

// Classic hair box in every game-back layer: left, top, width (printed by the script).
const HAIR = { x: 0, y: 0, w: 274 };

const layers = new Map<Style, Promise<HTMLImageElement>>();
const layer = (style: Style) => {
  if (!layers.has(style)) {
    const im = new Image();
    im.src = `./avatar/game-back-${style}.webp`;
    layers.set(style, im.decode().then(() => im));
  }
  return layers.get(style)!;
};

/** Swap the hair on a sheet of frames (cells of cw x ch) in place; mask is classify()'s, 2 = hair. */
export async function swapHair(ctx: CanvasRenderingContext2D, mask: Uint8Array, cw: number, ch: number, style: Style) {
  if (style === "classic") return;
  const im = await layer(style);
  const { width: w, height: h } = ctx.canvas, px = ctx.getImageData(0, 0, w, h), d = px.data;
  // Hair box per cell, before erasing.
  const cols = Math.round(w / cw), boxes = new Map<number, [number, number, number, number]>();
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (mask[y * w + x] !== 2) continue;
      const c = Math.floor(y / ch) * cols + Math.floor(x / cw), b = boxes.get(c);
      if (!b) boxes.set(c, [x, y, x, y]);
      else { b[0] = Math.min(b[0], x); b[2] = Math.max(b[2], x); b[3] = y; }
    }
  // Erase the hair, plus what classify leaves around it: the outline, dark nape shading and faded edge pixels.
  // Blue/teal (hood, scrubs), the white coat and skin next to the hair stay; the hair's dark purple outline (green below red) goes.
  const R = Math.max(3, Math.round(cw / 25));
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const p = y * w + x, i = p * 4, [r, g, b, a] = d.subarray(i, i + 4);
      if (mask[p] === 2) { d[i + 3] = 0; continue; }
      const box = boxes.get(Math.floor(y / ch) * cols + Math.floor(x / cw));
      // White low on the head is the coat collar; white up top is a hair highlight.
      const coat = Math.min(r, g, b) > 170 && !!box && y > (box[1] + box[3]) / 2;
      if (!a || mask[p] === 1 || (a > 200 && ((b > r + 10 && (b > 90 || g >= r)) || coat))) continue;
      search: for (let dy = -R; dy <= R; dy++)
        for (let dx = -R; dx <= R; dx++) {
          const X = x + dx, Y = y + dy;
          if (X >= 0 && Y >= 0 && X < w && Y < h && mask[Y * w + X] === 2) { d[i + 3] = 0; break search; }
        }
    }
  ctx.putImageData(px, 0, 0);
  ctx.save();
  ctx.globalCompositeOperation = "destination-over"; // behind the collar, hood and arms
  for (const [c, [x0, y0, x1]] of boxes) {
    const s = (x1 + 1 - x0) / HAIR.w, cx = (c % cols) * cw, cy = Math.floor(c / cols) * ch;
    ctx.save();
    ctx.beginPath(); ctx.rect(cx, cy, cw, ch); ctx.clip(); // a big head must not spill into the next frame
    ctx.drawImage(im, x0 - HAIR.x * s, y0 - HAIR.y * s, im.width * s, im.height * s);
    ctx.restore();
  }
  ctx.restore();
}
