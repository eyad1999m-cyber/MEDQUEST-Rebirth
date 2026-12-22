// Puts the woman's hairstyle on her game sprites. Those are drawn with the ponytail, so scripts/female-hair.py saved every
// frame without a head and heads.json says where the head goes: [turn, x, y, size], turn 0 from behind, 1 facing right, -1 left.
import type { Look } from "./colors";
import heads from "./heads.json";

const load = async (name: string) => { const im = new Image(); im.src = `./avatar/f-game/${name}.webp`; await im.decode(); return im; };
const frames = heads.frames as unknown as Record<string, [number, number, number, number][]>, top = heads.ref.top as Record<string, number>;
const cache = new Map<string, Promise<string>>();
/** URL of the sheet (cells of cw x ch) wearing the look's hairstyle; url itself for men, the ponytail or a sheet that has no headless copy. */
export function withHair(url: string, sheet: string, look: Look, cw: number, ch: number): Promise<string> {
  const style = look.girlHair, at = frames[sheet];
  if (look.gender !== "female" || style === "ponytail" || !at) return Promise.resolve(url);
  const key = `${sheet}|${style}`;
  if (!cache.has(key)) cache.set(key, Promise.all([load(sheet), load(`${style}-back`), load(`${style}-side`)]).then(async ([bare, back, side]) => {
    const c = document.createElement("canvas"), ctx = c.getContext("2d")!, cols = bare.width / cw;
    c.width = bare.width; c.height = bare.height;
    ctx.drawImage(bare, 0, 0);
    at.forEach(([turn, x, y, size], i) => {
      const view = turn ? "side" : "back", im = turn ? side : back, [rx, ry, r] = heads.ref[view], s = size / r;
      const up = y + (top[`${style}-${view}`] - ry) * s; // a high bun moves down a little rather than being cut off
      ctx.save();
      ctx.translate((i % cols) * cw, Math.floor(i / cols) * ch);
      ctx.beginPath(); ctx.rect(0, 0, cw, ch); ctx.clip();
      ctx.translate(x, y + Math.min(Math.max(0, 1 - up), size * 0.3));
      ctx.scale(turn < 0 ? -s : s, s);
      ctx.drawImage(im, -rx, -ry);
      ctx.restore();
    });
    return await new Promise<string>((ok, fail) => c.toBlob((b) => (b ? ok(URL.createObjectURL(b)) : fail(new Error("hairstyle failed")))));
  }).catch(() => { cache.delete(key); return url; })); // the ponytail beats no art
  return cache.get(key)!;
}
