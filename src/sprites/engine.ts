export const states = [
  "Idle",
  "Blink",
  "Walk",
  "Run",
  "Jump",
  "Slide",
  "Attack",
  "Damage",
  "Victory",
  "Defeat",
  "Drink",
  "Study",
  "Level Up",
] as const;
export type Animation =
  (typeof states)[number] | import("./deskRush").RearState;
export type Character = "Male" | "Female";
export type Point = { x: number; y: number };
export type Frame = Point & { offset: Point };
export type Clip = {
  image: HTMLImageElement;
  width: number;
  height: number;
  frames: Frame[];
  anchor: Point;
  fps: number;
  loop: boolean;
  name: string;
};
export type Variant = { character: Character; skin: string; outfit: string };
export function slot(v: Variant, state: Animation, set = "General") {
  return JSON.stringify([set, v.character, v.skin, v.outfit, state]);
}
export function grid(
  image: HTMLImageElement,
  name: string,
  width: number,
  height: number,
  count: number,
): Clip {
  const cols = image.naturalWidth / width,
    rows = image.naturalHeight / height;
  if (
    ![width, height, cols, rows, count].every(
      (n) => Number.isInteger(n) && n > 0,
    ) ||
    count > cols * rows ||
    count > 256
  )
    throw Error(
      "Use whole cells that divide the sheet exactly and 1–256 available frames.",
    );
  return {
    image,
    name,
    width,
    height,
    anchor: { x: Math.floor(width / 2), y: height },
    fps: 8,
    loop: true,
    frames: Array.from({ length: count }, (_, i) => ({
      x: (i % cols) * width,
      y: Math.floor(i / cols) * height,
      offset: { x: 0, y: 0 },
    })),
  };
}
export class Playback {
  frame = 0;
  playing = false;
  private fraction = 0;
  seek(frame: number) {
    this.frame = frame;
    this.fraction = 0;
  }
  advance(ms: number, clip: Pick<Clip, "fps" | "loop" | "frames">) {
    if (!this.playing) return;
    this.fraction += (ms * clip.fps) / 1000;
    const steps = Math.floor(this.fraction);
    this.fraction -= steps;
    const next = this.frame + steps,
      n = clip.frames.length;
    if (!clip.loop && next >= n) {
      this.seek(n - 1);
      this.playing = false;
    } else this.frame = next % n;
  }
}
// Anchor is fixed in world space. Offsets move artwork relative to it.
export function paint(
  ctx: CanvasRenderingContext2D,
  c: Clip,
  i: number,
  origin: Point,
  zoom: number,
) {
  const f = c.frames[i],
    s = Math.max(1, Math.round(zoom));
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(
    c.image,
    f.x,
    f.y,
    c.width,
    c.height,
    Math.round(origin.x + (f.offset.x - c.anchor.x) * s),
    Math.round(origin.y + (f.offset.y - c.anchor.y) * s),
    c.width * s,
    c.height * s,
  );
}
