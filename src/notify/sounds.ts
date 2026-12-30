// One sound per kind of notification. The ones about studying are recordings (scripts/notify-sounds.py), the rest is made with Web Audio; follows the Sound effects volume in Settings.
import { volumes } from "../sound.ts";

export type NoticeSound = "cards" | "friend" | "race" | "plan" | "missed" | "rank" | "timer" | "break";

type Out = { c: BaseAudioContext; out: AudioNode };
const C4 = 261.63, hz = (semis: number) => C4 * 2 ** (semis / 12); // notes below are semitones above middle C
function sine({ c, out }: Out, t: number, from: number, to: number, dur: number, vol: number, attack = 0.004) {
  const o = c.createOscillator(), g = c.createGain();
  o.frequency.setValueAtTime(from, t);
  if (to !== from) o.frequency.exponentialRampToValueAtTime(to, t + dur * 0.5);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out);
  o.start(t); o.stop(t + dur + 0.02);
}
// Wood: a round note with a short knock on top.
const marimba = (o: Out, t: number, n: number, vol = 0.6) => { const f = hz(n); sine(o, t, f, f, 0.5, vol); sine(o, t, f * 3.93, f * 3.93, 0.09, vol * 0.3, 0.002); sine(o, t, f * 9.2, f * 9.2, 0.03, vol * 0.1, 0.002); };
// Glass: the higher a partial, the sooner it dies.
const bell = (o: Out, t: number, n: number, dur: number, vol: number) => { const f = hz(n); [[1, 1, 1], [2, 0.4, 0.7], [3.01, 0.2, 0.45], [5.4, 0.08, 0.2]].forEach(([k, v, d]) => sine(o, t, f * k, f * k, dur * d, vol * v)); };
const drum = (o: Out, t: number, vol: number) => sine(o, t, 150, 62, 0.35, vol);
// Horn: two slightly detuned saws behind a filter that opens and closes.
function horn({ c, out }: Out, t: number, n: number, dur: number, vol: number) {
  const g = c.createGain(), lp = c.createBiquadFilter();
  lp.type = "lowpass"; lp.frequency.setValueAtTime(500, t); lp.frequency.exponentialRampToValueAtTime(2600, t + 0.06); lp.frequency.exponentialRampToValueAtTime(700, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.03); g.gain.setValueAtTime(vol, t + dur * 0.55); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  for (const cents of [-6, 6]) { const o = c.createOscillator(); o.type = "sawtooth"; o.frequency.value = hz(n); o.detune.value = cents; o.connect(lp); o.start(t); o.stop(t + dur + 0.02); }
  lp.connect(g).connect(out);
}
const draw: Record<NoticeSound, (o: Out, t: number) => void> = {
  // Two bright wooden runs up, then a glass chord: "come and review".
  cards: (o, t) => { [0, 0.4].forEach((d, k) => { drum(o, t + d, 0.4); [12, 16, 19, 24].forEach((n, i) => marimba(o, t + d + i * 0.08, n + (k && i === 3 ? 4 : 0))); }); [24, 28, 31].forEach((n, i) => bell(o, t + 0.84 + i * 0.03, n, 1.5, 0.34)); },
  // Two soft knocks and a warm "hel-lo".
  friend: (o, t) => { drum(o, t, 0.6); drum(o, t + 0.15, 0.6); bell(o, t + 0.4, 7, 0.7, 0.45); bell(o, t + 0.4, 16, 0.7, 0.3); bell(o, t + 0.62, 12, 1.3, 0.45); bell(o, t + 0.62, 19, 1.3, 0.32); },
  // A round horn call over a drum, as at the start of a race.
  race: (o, t) => { [[0, 0, 0.13], [0, 0.15, 0.13], [7, 0.3, 0.2], [12, 0.52, 0.75]].forEach(([n, d, len]) => { drum(o, t + d, 0.45); horn(o, t + d, n, len, 0.26); horn(o, t + d, n - 5, len, 0.12); }); bell(o, t + 0.52, 24, 1.1, 0.16); },
  // A calm four-note clock chime.
  plan: (o, t) => [16, 12, 14, 7].forEach((n, i) => { bell(o, t + i * 0.32, n, i === 3 ? 1.7 : 1, 0.5); if (i === 3) bell(o, t + i * 0.32, -5, 1.7, 0.3); }),
  // Three falling notes in minor, then once more: something was left behind.
  missed: (o, t) => [0, 0.72].forEach((d, k) => { [9, 5, 2].forEach((n, i) => { marimba(o, t + d + i * 0.15, n, k ? 0.5 : 0.65); bell(o, t + d + i * 0.15, n, i === 2 ? 1 : 0.4, 0.22); }); drum(o, t + d + 0.3, 0.6); }),
  // A harp run up to a sparkle.
  rank: (o, t) => { [12, 14, 16, 19, 21, 24, 28].forEach((n, i) => bell(o, t + i * 0.065, n, 0.7, 0.32)); [31, 36, 40].forEach((n, i) => bell(o, t + 0.5 + i * 0.08, n, 1.2, 0.2)); [12, 19].forEach((n) => bell(o, t + 0.5, n, 1.4, 0.3)); },
  timer: (o, t) => draw.plan(o, t), // only when the recording can't be loaded
  break: (o, t) => [0, 1.1].forEach((d) => [12, 16, 21].forEach((n, i) => bell(o, t + d + i * 0.18, n, 1, 0.45))), // the same
};
export const lengthOf: Record<NoticeSound, number> = { cards: 3, friend: 1.9, race: 1.6, plan: 3.6, missed: 2, rank: 1.9, timer: 4.6, break: 4.4 };
// Brings the six to about the same loudness, with the flashcards a little above the rest.
const level: Record<NoticeSound, number> = { cards: 1.2, friend: 1.2, race: 1, plan: 0.95, missed: 0.65, rank: 1.05, timer: 0.95, break: 0.95 };
const rooms = new WeakMap<BaseAudioContext, AudioBuffer>();
// A small room's echo: noise that fades out in under a second.
function room(c: BaseAudioContext) {
  let b = rooms.get(c);
  if (!b) {
    b = c.createBuffer(2, Math.ceil(c.sampleRate * 0.9), c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0, last = 0; i < d.length; i++) d[i] = last = last * 0.6 + (Math.random() * 2 - 1) * 0.4 * (1 - i / d.length) ** 3; }
    rooms.set(c, b);
  }
  return b;
}
/** Draws one sound into any audio context, so it can also be rendered to a file. */
export function schedule(c: BaseAudioContext, kind: NoticeSound, t: number, volume = 1) {
  const g = c.createGain(), limit = c.createDynamicsCompressor(), end = c.createGain(), echo = c.createConvolver(), wet = c.createGain();
  g.gain.value = level[kind]; end.gain.value = 0.8 * volume; wet.gain.value = 0.25; echo.buffer = room(c);
  limit.threshold.value = -12; limit.ratio.value = 6; limit.attack.value = 0.003; limit.release.value = 0.12;
  g.connect(limit); g.connect(echo).connect(wet).connect(limit); limit.connect(end).connect(c.destination);
  draw[kind]({ c, out: g }, t);
}

// A deck being shuffled, the Focus Lab centrifuge winding down, a pencil writing the plan, the centrifuge starting again.
const recorded: NoticeSound[] = ["cards", "timer", "plan", "break"], tapes = new Map<NoticeSound, AudioBuffer | null>(); // null: not loaded, use the drawn sound
async function load(c: AudioContext, kind: NoticeSound) {
  if (tapes.get(kind)) return;
  try { const r = await fetch(`/notify/${kind}.mp3`); if (!r.ok) throw r.status; tapes.set(kind, await c.decodeAudioData(await r.arrayBuffer())); } catch { tapes.set(kind, null); }
}
function playTape(c: AudioContext, tape: AudioBuffer, t: number, volume: number) {
  const s = c.createBufferSource(), g = c.createGain();
  s.buffer = tape; g.gain.value = volume; s.connect(g).connect(c.destination); s.start(t);
}

let ctx: AudioContext | undefined, free = 0;
const waiting = new Set<NoticeSound>();
const touches = ["pointerdown", "pointerup", "keydown"];
function flush() {
  if (ctx?.state !== "running") return;
  touches.forEach((e) => removeEventListener(e, wake, true));
  for (const kind of waiting) if (!recorded.includes(kind) || tapes.has(kind)) { // one after another, never on top of each other
    const at = Math.max(ctx.currentTime + 0.03, free), tape = tapes.get(kind);
    if (tape) playTape(ctx, tape, at, volumes().effects); else schedule(ctx, kind, at, volumes().effects);
    free = at + lengthOf[kind];
    waiting.delete(kind);
  }
}
function wake() { ctx?.resume().then(flush, () => {}); }
/** Plays now, or at the student's first click or key press: browsers keep a page silent until then. */
export function playNotice(kind: NoticeSound) {
  try {
    ctx ??= new AudioContext();
    waiting.add(kind);
    if (recorded.includes(kind)) void load(ctx, kind).then(flush);
    touches.forEach((e) => addEventListener(e, wake, true));
    if (ctx.state === "running") flush(); else wake();
  } catch { /* no audio: stay silent */ }
}
