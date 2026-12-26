import type { TimerKind } from "./roomTimers";

// Study room sounds, all made with Web Audio so no sound files ship: a different jingle for each timer kind and the end sound of each special timer.
/** leaveAlarm is off unless switched on: students watch lectures in other apps (YouTube) while the timer runs. */
export type SoundSettings = { leaveAlarm: boolean; alerts: boolean; vol: number; alpha: boolean; link: string };
const key = "medquest.room.sound.v1";
const defaultLink = "https://www.youtube.com/watch?v=GmHrbefiiSI"; // the owner's focus sound

export function readSound(): SoundSettings {
  try { const s = JSON.parse(localStorage.getItem(key) ?? "{}"); return { leaveAlarm: s.leaveAlarm === true, alerts: s.alerts ?? true, vol: Number.isFinite(s.vol) ? Math.min(1, Math.max(0, s.vol)) : .5, alpha: s.alpha === true, link: typeof s.link === "string" ? s.link : defaultLink }; }
  catch { return { leaveAlarm: false, alerts: true, vol: .5, alpha: false, link: defaultLink }; }
}
export const soundChanged = "medquest:sound-changed"; // the header panel and the Focus Lab show the same switches
export const writeSound = (s: SoundSettings) => { localStorage.setItem(key, JSON.stringify(s)); dispatchEvent(new Event(soundChanged)); };

type Note = [from: number, at: number, length: number, wave: OscillatorType, to?: number];
// The plain timer rings a tune (special timers use their own sounds, see startTimerSound).
const tune: Note[] = [[784, 0, .3, "sine"], [988, .15, .3, "sine"], [1175, .3, .6, "sine"]];
// A finished round plays its tune once; the whole timer finishing plays it twice.
export function playEnd(kind: TimerKind | null, finalRound: boolean) {
  const { alerts, vol } = readSound();
  if (!alerts) return;
  // A special timer ends with its own sound (flame, dripping water, bubbles...) for a few seconds.
  if (kind) { const stop = startTimerSound(kind, Math.max(vol, .3), 1.6); setTimeout(stop, finalRound ? 7000 : 4500); return; }
  try {
    const ctx = new AudioContext(); ctx.resume();
    const t0 = ctx.currentTime;
    const gain = .2;
    for (let rep = 0; rep < (finalRound ? 2 : 1); rep++)
      for (const [f, at, len, wave, to] of tune) {
        const o = ctx.createOscillator(), g = ctx.createGain(), t = t0 + rep * 1.8 + at;
        o.type = wave; o.frequency.setValueAtTime(f, t);
        if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
        g.gain.setValueAtTime(.0001, t);
        g.gain.exponentialRampToValueAtTime(gain * vol, t + .03);
        g.gain.exponentialRampToValueAtTime(.0001, t + len);
        o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len + .05);
      }
    setTimeout(() => ctx.close(), (finalRound ? 5000 : 3000));
  } catch { /* no audio: stay silent */ }
}

// The sound a special timer ends with: candle flame, dripping ice, bubbling potion, falling sand, crackling fire, a breeze with birds.
const timerSounds: Record<TimerKind, { rumble?: number; hiss?: number; every: [number, number]; blip: (ctx: AudioContext, out: AudioNode) => void }> = {
  candle: { rumble: 120, every: [.4, 2.2], blip: (c, o) => burst(c, o, .03, 3000, .5) }, // soft flame flicker
  ice: { every: [.9, 2.8], blip: (c, o) => { tone(c, o, 1900, 800, .09, .5); tone(c, o, 1500, 700, .09, .2, .13); } }, // water drops
  potion: { every: [.15, .8], blip: (c, o) => { const f = 180 + Math.random() * 250; tone(c, o, f, f * 2.2, .12, .45); } }, // bubbles
  hourglass: { hiss: 3500, every: [3, 6], blip: (c, o) => tone(c, o, 900, 850, .04, .35) }, // sand and a rare tick
  fireplace: { rumble: 180, every: [.08, .6], blip: (c, o) => burst(c, o, .02 + Math.random() * .04, 1800 + Math.random() * 2500, .9) }, // crackling logs
  tree: { rumble: 300, every: [3, 8], blip: (c, o) => { const f = 2400 + Math.random() * 1200; tone(c, o, f, f * 1.3, .07, .4); tone(c, o, f * 1.1, f * 1.5, .07, .4, .11); } }, // breeze and birds
};
function tone(c: AudioContext, out: AudioNode, from: number, to: number, len: number, level: number, delay = 0) {
  const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + delay;
  o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(level, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + len + .05);
  o.connect(g).connect(out); o.start(t); o.stop(t + len + .1);
}
function noiseSource(c: AudioContext, len: number) {
  const b = c.createBuffer(1, c.sampleRate * len, c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const n = c.createBufferSource(); n.buffer = b; return n;
}
function burst(c: AudioContext, out: AudioNode, len: number, freq: number, level: number) {
  const n = noiseSource(c, 1), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime;
  f.type = "highpass"; f.frequency.value = freq;
  g.gain.setValueAtTime(level, t); g.gain.exponentialRampToValueAtTime(.0001, t + len);
  n.connect(f).connect(g).connect(out); n.start(t, Math.random()); n.stop(t + len + .02);
}
export function startTimerSound(kind: TimerKind, vol: number, boost = 1): () => void {
  let ctx: AudioContext;
  try { ctx = new AudioContext(); } catch { return () => {}; }
  ctx.resume();
  const resume = () => ctx.resume();
  addEventListener("pointerdown", resume, { once: true });
  const spec = timerSounds[kind], master = ctx.createGain(), stops: (() => void)[] = [];
  master.gain.value = vol * vol * .4 * boost; master.connect(ctx.destination);
  for (const [type, freq, gain] of [["lowpass", spec.rumble, .5], ["highpass", spec.hiss, .08]] as const) {
    if (!freq) continue;
    const n = noiseSource(ctx, 2), f = ctx.createBiquadFilter(), g = ctx.createGain();
    n.loop = true; f.type = type; f.frequency.value = freq; g.gain.value = gain;
    n.connect(f).connect(g).connect(master); n.start(); stops.push(() => n.stop());
  }
  let alive = true, timer = 0;
  const next = () => { timer = window.setTimeout(() => { if (!alive) return; spec.blip(ctx, master); next(); }, (spec.every[0] + Math.random() * (spec.every[1] - spec.every[0])) * 1000); };
  next();
  return () => { alive = false; clearTimeout(timer); removeEventListener("pointerdown", resume); stops.forEach((s) => s()); ctx.close(); };
}

// Alpha waves: two quiet tones, 200 Hz in the left ear and 210 Hz in the right, so the brain hears a 10 Hz beat. Needs headphones.
export function startAlpha(vol: number): () => void {
  let ctx: AudioContext;
  try { ctx = new AudioContext(); } catch { return () => {}; }
  ctx.resume();
  const resume = () => ctx.resume();
  addEventListener("pointerdown", resume, { once: true });
  const master = ctx.createGain(); master.gain.value = vol * .12; master.connect(ctx.destination);
  const oscs = [200, 210].map((f, i) => {
    const o = ctx.createOscillator(), pan = ctx.createStereoPanner();
    o.frequency.value = f; pan.pan.value = i ? 1 : -1; o.connect(pan).connect(master); o.start(); return o;
  });
  return () => { removeEventListener("pointerdown", resume); oscs.forEach((o) => o.stop()); ctx.close(); };
}
/** The video id of a YouTube link (watch, youtu.be or embed), or null. */
export function youtubeId(link: string): string | null {
  return /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|live\/)|youtu\.be\/)([\w-]{11})/.exec(link.trim())?.[1] ?? null;
}

// Loud, unpleasant alarm for a student who left the page during a focus session. Returns a stop function.
export function startAlarm(): () => void {
  let ctx: AudioContext;
  try { ctx = new AudioContext(); } catch { return () => {}; }
  ctx.resume();
  const beep = () => {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
    o.type = "square"; o.frequency.setValueAtTime(880, t); o.frequency.setValueAtTime(660, t + .15);
    g.gain.setValueAtTime(.25, t); g.gain.setValueAtTime(.0001, t + .3);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + .32);
  };
  beep();
  const id = setInterval(beep, 500);
  return () => { clearInterval(id); ctx.close(); };
}
