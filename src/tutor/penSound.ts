// The pen's own sounds, made with Web Audio so no sound file ships. They follow the Sound effects volume in Settings.
import { volumes } from "../sound";

let ctx: AudioContext | undefined, scratch: { gain: GainNode; tone: BiquadFilterNode } | undefined;
function context() {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume().catch(() => {});
    return ctx;
  } catch { return undefined; } // no sound on this device: writing goes on without it
}
function noise(c: AudioContext, seconds: number) {
  const b = c.createBuffer(1, Math.ceil(c.sampleRate * seconds), c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = c.createBufferSource();
  s.buffer = b;
  return s;
}
/** The nib on paper: call it on every move with the distance travelled (in pixels); it falls silent by itself when the calls stop. */
export function writing(far: number) {
  const c = context();
  if (!c) return;
  if (!scratch) {
    const s = noise(c, 2), tone = c.createBiquadFilter(), gain = c.createGain();
    s.loop = true; tone.type = "bandpass"; tone.Q.value = 0.8; gain.gain.value = 0;
    s.connect(tone).connect(gain).connect(c.destination); s.start();
    scratch = { gain, tone };
  }
  const speed = Math.min(1, far / 25), g = scratch.gain.gain, t = c.currentTime;
  scratch.tone.frequency.setTargetAtTime(1800 + speed * 2600, t, 0.03);
  g.cancelScheduledValues(t);
  g.setTargetAtTime((0.02 + speed * 0.09) * volumes().effects, t, 0.02);
  g.setTargetAtTime(0, t + 0.06, 0.03);
}
/** rub: the eraser took something away. pop: a shape was set down. */
export function effect(kind: "rub" | "pop") {
  const c = context(), v = volumes().effects;
  if (!c || !v) return;
  const g = c.createGain(), t = c.currentTime, long = kind === "rub" ? 0.16 : 0.12;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime((kind === "rub" ? 0.12 : 0.2) * v, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + long);
  g.connect(c.destination);
  if (kind === "rub") { const s = noise(c, long), f = c.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 900; s.connect(f).connect(g); s.start(t); return; }
  const o = c.createOscillator();
  o.frequency.setValueAtTime(420, t); o.frequency.exponentialRampToValueAtTime(840, t + 0.07);
  o.connect(g); o.start(t); o.stop(t + long);
}
