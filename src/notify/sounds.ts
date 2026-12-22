// One sound per kind of notification, made with Web Audio so no sound file ships. Loud on purpose; follows the Sound effects volume in Settings.
import { volumes } from "../sound.ts";

export type NoticeSound = "cards" | "friend" | "race" | "plan" | "missed" | "rank";

type Out = { c: BaseAudioContext; out: AudioNode };
function note({ c, out }: Out, t: number, type: OscillatorType, from: number, to: number, dur: number, vol: number) {
  const o = c.createOscillator(), g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  if (to !== from) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out);
  o.start(t); o.stop(t + dur + 0.02);
}
// A struck bell: the note, its octave and a high ring that dies first.
const bell = (o: Out, t: number, f: number, dur: number, vol: number) => {
  note(o, t, "sine", f, f, dur, vol); note(o, t, "triangle", f * 2, f * 2, dur * 0.6, vol * 0.45); note(o, t, "sine", f * 4.1, f * 4.1, dur * 0.25, vol * 0.25);
};
const draw: Record<NoticeSound, (o: Out, t: number) => void> = {
  // Two quick runs up and a long bell on top: the loudest one, "come and review".
  cards: (o, t) => { [0, 0.42].forEach((d) => [659, 831, 988].forEach((f, i) => { note(o, t + d + i * 0.09, "triangle", f, f, 0.2, 0.75); note(o, t + d + i * 0.09, "square", f, f, 0.1, 0.12); })); bell(o, t + 0.84, 1319, 1.1, 0.8); },
  // Knock, knock, then a warm hello.
  friend: (o, t) => { [0, 0.16].forEach((d) => { note(o, t + d, "sine", 210, 110, 0.12, 1); note(o, t + d, "square", 420, 200, 0.04, 0.2); }); bell(o, t + 0.42, 698, 0.5, 0.6); bell(o, t + 0.6, 1047, 0.8, 0.65); },
  // A short horn call, as at the start of a race.
  race: (o, t) => [[392, 0, 0.12], [392, 0.14, 0.12], [523, 0.28, 0.16], [784, 0.46, 0.55]].forEach(([f, d, len]) => { note(o, t + d, "sawtooth", f, f, len, 0.32); note(o, t + d, "square", f / 2, f / 2, len, 0.16); note(o, t + d, "sine", f, f, len, 0.4); }),
  // A calm four-note clock chime.
  plan: (o, t) => [784, 622, 698, 466].forEach((f, i) => bell(o, t + i * 0.3, f, i === 3 ? 1.2 : 0.6, 0.6)),
  // Low and falling, twice: something was left behind.
  missed: (o, t) => [0, 0.62].forEach((d) => { note(o, t + d, "triangle", 440, 415, 0.24, 0.8); note(o, t + d + 0.25, "triangle", 311, 233, 0.4, 0.9); note(o, t + d + 0.25, "square", 155, 117, 0.35, 0.18); }),
  // A climb of five steps.
  rank: (o, t) => { [523, 587, 659, 784, 1047].forEach((f, i) => note(o, t + i * 0.08, "triangle", f, f, 0.18, 0.6)); bell(o, t + 0.42, 1568, 0.9, 0.55); },
};
export const noticeSounds = Object.keys(draw) as NoticeSound[];
export const lengthOf: Record<NoticeSound, number> = { cards: 2, friend: 1.5, race: 1.1, plan: 2.2, missed: 1.4, rank: 1.4 };
/** Draws one sound into any audio context, so it can also be rendered to a file. */
export function schedule(c: BaseAudioContext, kind: NoticeSound, t: number, volume = 1) {
  const g = c.createGain(), limit = c.createDynamicsCompressor();
  g.gain.value = 0.86 * volume; limit.threshold.value = -8; limit.ratio.value = 12; limit.attack.value = 0.002;
  g.connect(limit).connect(c.destination);
  draw[kind]({ c, out: g }, t);
}

let ctx: AudioContext | undefined, free = 0;
const waiting = new Set<NoticeSound>();
const touches = ["pointerdown", "pointerup", "keydown"];
function flush() {
  if (ctx?.state !== "running") return;
  touches.forEach((e) => removeEventListener(e, wake, true));
  for (const kind of waiting) { // one after another, never on top of each other
    const at = Math.max(ctx.currentTime + 0.03, free);
    schedule(ctx, kind, at, volumes().effects);
    free = at + lengthOf[kind];
  }
  waiting.clear();
}
function wake() { ctx?.resume().then(flush, () => {}); }
/** Plays now, or at the student's first click or key press: browsers keep a page silent until then. */
export function playNotice(kind: NoticeSound) {
  try {
    ctx ??= new AudioContext();
    waiting.add(kind);
    touches.forEach((e) => addEventListener(e, wake, true));
    if (ctx.state === "running") flush(); else wake();
  } catch { /* no audio: stay silent */ }
}
