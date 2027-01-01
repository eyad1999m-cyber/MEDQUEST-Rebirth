// Player volume settings shared by every game: effects and background music, each 0..1.
const key = "medquest.sound.v1";
export type Volumes = { effects: number; music: number };
const clamp = (n: unknown, d: number) => (typeof n === "number" && n >= 0 && n <= 1 ? n : d);
export function readVolumes(storage: Pick<Storage, "getItem"> | undefined = globalThis.localStorage): Volumes {
  try { const v = JSON.parse(storage?.getItem(key) ?? "null"); return { effects: clamp(v?.effects, 1), music: clamp(v?.music, 1) }; }
  catch { return { effects: 1, music: 1 }; }
}
let current: Volumes | undefined;
export const volumes = () => (current ??= readVolumes());
export function setVolumes(v: Volumes, storage: Pick<Storage, "setItem"> | undefined = globalThis.localStorage) {
  current = { effects: clamp(v.effects, 1), music: clamp(v.music, 1) };
  try { storage?.setItem(key, JSON.stringify(current)); } catch { /* storage blocked */ }
  globalThis.dispatchEvent?.(new Event("medquest:sound"));
}
