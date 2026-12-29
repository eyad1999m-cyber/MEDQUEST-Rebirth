// Battle sounds, synthesized with Web Audio so no sound files ship.
export type Sound = "zap" | "page" | "clang" | "dart" | "splash" | "slash" | "shock" | "hit" | "throw" | "hurt" | "win" | "lose" | "tick" | "boom" | "right" | "wrong" | "chime" | "crack" | "shatter" | "restore" | "snip" | "alarm" | "beep" | "defused";
import { volumes } from "../sound";

let ctx: AudioContext | undefined;
// Every sound goes through one of two buses so the Settings volume sliders reach all games.
let fxBus: GainNode | undefined, musicBus: GainNode | undefined;
function buses(c: AudioContext) {
  if (!fxBus || !musicBus) {
    fxBus = c.createGain(); musicBus = c.createGain();
    fxBus.connect(c.destination); musicBus.connect(c.destination);
    const apply = () => { const v = volumes(); fxBus!.gain.value = v.effects; musicBus!.gain.value = v.music; };
    apply(); addEventListener("medquest:sound", apply);
  }
  return { fx: fxBus, music: musicBus };
}
const muteKey = "medquest.battle.muted.v1";
export const isMuted = () => { try { return localStorage.getItem(muteKey) === "1"; } catch { return false; } };
export const setMuted = (m: boolean) => { try { localStorage.setItem(muteKey, m ? "1" : "0"); } catch { /* storage blocked */ } };

function tone(c: AudioContext, t: number, type: OscillatorType, from: number, to: number, dur: number, vol: number, out: AudioNode = buses(c).fx) {
  const o = c.createOscillator(), g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out);
  o.start(t); o.stop(t + dur);
}
function noise(c: AudioContext, t: number, dur: number, freq: number, vol: number, out: AudioNode = buses(c).fx) {
  const b = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = b; f.type = "bandpass"; f.frequency.value = freq; f.Q.value = 0.8;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(out);
  s.start(t);
}

// A long, darkened echo: makes Revenge Mode sounds ring out as if in an empty hall.
let hall: AudioNode | undefined;
function echo(c: AudioContext) {
  if (hall) return hall;
  const input = c.createGain(), delay = c.createDelay(2), back = c.createGain(), tone = c.createBiquadFilter();
  delay.delayTime.value = 0.42; back.gain.value = 0.55; tone.type = "lowpass"; tone.frequency.value = 2200;
  const fx = buses(c).fx;
  input.connect(fx); input.connect(delay).connect(tone).connect(back).connect(delay); tone.connect(fx);
  return (hall = input);
}
const audio = () => { try { ctx ??= new AudioContext(); void ctx.resume(); return ctx; } catch { return undefined; } };

// Revenge Mode backdrop: a slow, breathing low drone with stray memory chimes. Returns a stop function.
export function startAmbient() {
  const c = isMuted() ? undefined : audio();
  if (!c) return () => {};
  const out = c.createGain(), lp = c.createBiquadFilter(), lfo = c.createOscillator(), depth = c.createGain(), t = c.currentTime;
  lp.type = "lowpass"; lp.frequency.value = 700;
  out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(0.05, t + 3);
  lfo.frequency.value = 0.08; depth.gain.value = 0.025; lfo.connect(depth).connect(out.gain); lfo.start();
  const voices = [110, 164.8, 220.6, 329.2].map((f, i) => { const o = c.createOscillator(); o.type = i % 2 ? "triangle" : "sine"; o.frequency.value = f; o.detune.value = i * 4 - 6; o.connect(lp); o.start(); return o; });
  lp.connect(out).connect(buses(c).music);
  const notes = [880, 988, 1175, 1319, 1568];
  const twinkle = setInterval(() => { const n = notes[Math.floor(Math.random() * notes.length)]; tone(c, c.currentTime, "sine", n, n, 2.2, 0.018, buses(c).music); }, 3200);
  return () => {
    clearInterval(twinkle);
    const now = c.currentTime;
    out.gain.cancelScheduledValues(now); out.gain.setValueAtTime(out.gain.value, now); out.gain.exponentialRampToValueAtTime(0.0001, now + 1);
    [...voices, lfo].forEach((o) => o.stop(now + 1.1));
  };
}

// Bomb Defusal backdrop: a low pulsing drone and a quiet clock tick each second. Returns a stop function.
export function startTension() {
  const c = isMuted() ? undefined : audio();
  if (!c) return () => {};
  const out = c.createGain(), lp = c.createBiquadFilter(), drone = c.createOscillator(), sub = c.createOscillator(), lfo = c.createOscillator(), depth = c.createGain(), t = c.currentTime;
  lp.type = "lowpass"; lp.frequency.value = 220;
  out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(0.06, t + 1.5);
  drone.type = "sawtooth"; drone.frequency.value = 55; sub.type = "sine"; sub.frequency.value = 41.2;
  lfo.frequency.value = 1.6; depth.gain.value = 0.035; lfo.connect(depth).connect(out.gain);
  drone.connect(lp); sub.connect(lp); lp.connect(out).connect(buses(c).music);
  [drone, sub, lfo].forEach((o) => o.start());
  const m = buses(c).music, clock = setInterval(() => { const n = c.currentTime; tone(c, n, "square", 2600, 2500, 0.015, 0.02, m); tone(c, n + 0.5, "square", 2100, 2000, 0.015, 0.014, m); }, 1000);
  return () => {
    clearInterval(clock);
    const now = c.currentTime;
    out.gain.cancelScheduledValues(now); out.gain.setValueAtTime(out.gain.value, now); out.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
    [drone, sub, lfo].forEach((o) => o.stop(now + 0.35));
  };
}

// A monster's battle music, as data so each new monster only needs one line in fight.ts.
// Steps are eighth notes; numbers are semitones above root, null is a rest.
export type Theme = {
  bpm: number; root: number; bass: number[]; arp: (number | null)[];
  lead: OscillatorType; drone: OscillatorType; cutoff: number; bubble?: boolean;
};
const pitch = (root: number, semis: number) => root * 2 ** (semis / 12);
export function startTheme(theme: Theme) {
  const c = isMuted() ? undefined : audio();
  if (!c) return () => {};
  const m = buses(c).music, out = c.createGain(), lp = c.createBiquadFilter(), drone = c.createOscillator(), t0 = c.currentTime;
  lp.type = "lowpass"; lp.frequency.value = theme.cutoff;
  out.gain.setValueAtTime(0.0001, t0); out.gain.exponentialRampToValueAtTime(1, t0 + 2);
  out.connect(m); lp.connect(out);
  const dg = c.createGain(); dg.gain.value = 0.03; drone.type = theme.drone; drone.frequency.value = theme.root / 2; drone.connect(dg).connect(lp); drone.start();
  const step = 30 / theme.bpm;
  let next = t0 + 0.1, n = 0;
  const schedule = () => {
    while (next < c.currentTime + 0.25) {
      const i = n % theme.arp.length, bar = Math.floor(n / 8) % theme.bass.length, note = theme.arp[i];
      if (n % 8 === 0) tone(c, next, "triangle", pitch(theme.root, theme.bass[bar]), pitch(theme.root, theme.bass[bar]) * 0.99, step * 7.5, 0.12, lp);
      if (note !== null) { const f = pitch(theme.root * 4, note + theme.bass[bar]); tone(c, next, theme.lead, theme.bubble ? f * 1.6 : f, f, step * (theme.bubble ? 0.7 : 0.9), 0.035, lp); }
      if (theme.bubble && Math.random() < 0.12) { const f = 300 + Math.random() * 500; tone(c, next + step / 2, "sine", f, f * 2.2, 0.08, 0.025, out); }
      next += step; n++;
    }
  };
  schedule();
  const timer = setInterval(schedule, 100);
  return () => {
    clearInterval(timer);
    const now = c.currentTime;
    out.gain.cancelScheduledValues(now); out.gain.setValueAtTime(out.gain.value, now); out.gain.exponentialRampToValueAtTime(0.0001, now + 0.8);
    drone.stop(now + 0.9);
  };
}

export function play(sound: Sound) {
  const c = isMuted() ? undefined : audio();
  if (!c) return;
  const t = c.currentTime;
  switch (sound) {
    case "zap": tone(c, t, "sawtooth", 500, 1600, 0.16, 0.08); tone(c, t, "sine", 900, 2400, 0.2, 0.06); break;
    case "page": noise(c, t, 0.3, 3000, 0.09); noise(c, t + 0.22, 0.14, 1500, 0.12); break;
    case "clang": tone(c, t, "square", 320, 90, 0.14, 0.1); tone(c, t + 0.03, "sine", 1250, 1180, 0.45, 0.1); break;
    case "dart": noise(c, t, 0.1, 2600, 0.22); tone(c, t, "triangle", 1400, 500, 0.16, 0.1); break;
    case "splash": noise(c, t, 0.32, 700, 0.35); tone(c, t, "sine", 260, 620, 0.12, 0.12); tone(c, t + 0.1, "sine", 420, 900, 0.1, 0.08); break;
    case "slash": noise(c, t, 0.16, 4200, 0.35); tone(c, t, "triangle", 2600, 900, 0.14, 0.06); break;
    case "shock": tone(c, t, "sawtooth", 90, 60, 0.3, 0.16); noise(c, t, 0.28, 3200, 0.25); tone(c, t + 0.04, "square", 1900, 300, 0.2, 0.05); break;
    case "hit": tone(c, t, "sine", 180, 50, 0.22, 0.35); noise(c, t, 0.18, 900, 0.35); tone(c, t + 0.04, "triangle", 420, 160, 0.16, 0.12); break;
    case "throw": tone(c, t, "triangle", 140, 320, 0.18, 0.14); noise(c, t, 0.12, 400, 0.12); break;
    case "hurt": tone(c, t, "square", 380, 110, 0.28, 0.12); noise(c, t, 0.22, 300, 0.4); tone(c, t, "sine", 120, 40, 0.3, 0.3); break;
    case "win": [523, 659, 784, 1047].forEach((f, i) => tone(c, t + i * 0.1, "triangle", f, f, 0.22, 0.12)); break;
    case "tick": tone(c, t, "square", 1800, 1700, 0.03, 0.05); break;
    case "right": tone(c, t, "triangle", 660, 990, 0.12, 0.12); break;
    case "wrong": tone(c, t, "square", 220, 150, 0.2, 0.1); break;
    case "boom": noise(c, t, 0.25, 2500, 0.7); noise(c, t, 2.2, 90, 1); tone(c, t, "sine", 110, 25, 1.8, 0.8); noise(c, t + 0.15, 1.6, 300, 0.45); noise(c, t + 0.4, 1.4, 160, 0.3); break;
    case "chime": { const h = echo(c); [1568, 2349, 3136].forEach((f, i) => tone(c, t + i * 0.03, "sine", f, f, 1.4 - i * 0.3, 0.09 / (i + 1), h)); tone(c, t, "triangle", 784, 1568, 0.25, 0.04, h); break; }
    case "crack": { const h = echo(c); noise(c, t, 0.07, 4200, 0.5, h); noise(c, t + 0.05, 0.12, 2600, 0.35, h); tone(c, t, "sine", 160, 60, 0.4, 0.25, h); tone(c, t + 0.02, "square", 2900, 1700, 0.08, 0.03, h); break; }
    case "shatter": { const h = echo(c); noise(c, t, 0.5, 3800, 0.6, h); noise(c, t, 1.6, 1200, 0.3, h); tone(c, t, "sine", 90, 30, 1.4, 0.4, h); for (let i = 0; i < 14; i++) { const f = 2200 + Math.random() * 3000, at = t + 0.05 + Math.random() * 1.3; tone(c, at, "sine", f, f * 0.98, 0.35, 0.035, h); } break; }
    case "restore": { const h = echo(c); [523, 659, 784, 1047, 1319].forEach((f, i) => tone(c, t + i * 0.12, "sine", f, f, 2.4, 0.07, h)); tone(c, t, "triangle", 262, 262, 2.6, 0.05, h); break; }
    case "snip": noise(c, t, 0.05, 5200, 0.6); tone(c, t, "triangle", 1400, 2200, 0.06, 0.1); tone(c, t + 0.07, "sine", 988, 988, 0.18, 0.12); tone(c, t + 0.16, "sine", 1319, 1319, 0.25, 0.12); break;
    case "alarm": [0, 0.18, 0.36].forEach((d, i) => tone(c, t + d, "square", i % 2 ? 620 : 880, i % 2 ? 600 : 860, 0.16, 0.12)); tone(c, t, "sine", 90, 40, 0.5, 0.45); noise(c, t, 0.25, 400, 0.3); break;
    case "beep": tone(c, t, "square", 1960, 1960, 0.09, 0.09); tone(c, t, "sine", 70, 40, 0.18, 0.4); break;
    case "defused": tone(c, t, "sawtooth", 420, 60, 0.7, 0.08); [523, 659, 784, 1047].forEach((f, i) => tone(c, t + 0.35 + i * 0.1, "triangle", f, f, 0.3, 0.12)); break;
    case "lose": [392, 330, 262, 196].forEach((f, i) => tone(c, t + i * 0.14, "triangle", f, f * 0.97, 0.26, 0.11)); break;
  }
}

// Boost drinks: a reveal sound that grows with rarity, and a drinking sound for each drink.
export type DrinkSound = "tea" | "coffee" | "nescafe" | "redbull" | "monster";
const notes = (c: AudioContext, t: number, fs: number[], step: number, type: OscillatorType, dur: number, vol: number) => fs.forEach((f, i) => tone(c, t + i * step, type, f, f, dur, vol));
const sparkle = (c: AudioContext, t: number, n: number, spread: number) => { for (let i = 0; i < n; i++) { const f = 2400 + Math.random() * 2600; tone(c, t + Math.random() * spread, "sine", f, f, 0.25, 0.03); } };
export function playReveal(drink: DrinkSound) {
  const c = isMuted() ? undefined : audio();
  if (!c) return;
  const t = c.currentTime;
  switch (drink) {
    case "tea": notes(c, t, [784, 1175], 0.12, "sine", 0.5, 0.1); break;
    case "coffee": notes(c, t, [659, 784, 988], 0.1, "triangle", 0.45, 0.1); sparkle(c, t + 0.25, 4, 0.3); break;
    case "nescafe": tone(c, t, "sine", 300, 1200, 0.4, 0.05); notes(c, t + 0.3, [784, 988, 1175, 1568], 0.09, "triangle", 0.5, 0.1); sparkle(c, t + 0.4, 10, 0.6); break;
    case "redbull": noise(c, t, 0.7, 1800, 0.12); tone(c, t, "sawtooth", 200, 900, 0.7, 0.05); tone(c, t + 0.7, "sine", 110, 50, 0.6, 0.45); notes(c, t + 0.7, [523, 659, 784, 1047], 0, "sawtooth", 0.9, 0.04); for (let i = 0; i < 5; i++) tone(c, t + 0.75 + i * 0.09, "square", 2400, 600, 0.06, 0.03); sparkle(c, t + 0.8, 10, 0.8); break;
    case "monster": noise(c, t, 1.1, 900, 0.15); tone(c, t, "sawtooth", 120, 1000, 1.1, 0.06); tone(c, t + 1.1, "sine", 90, 30, 1.2, 0.7); noise(c, t + 1.1, 0.5, 200, 0.4); notes(c, t + 1.15, [392, 523, 659, 784, 1047], 0.11, "sawtooth", 0.7, 0.05); notes(c, t + 1.15, [784, 1047, 1319, 1568, 2093], 0.11, "triangle", 0.9, 0.06); sparkle(c, t + 1.3, 22, 1.4); break;
  }
}
export function playDrink(drink: DrinkSound) {
  const c = isMuted() ? undefined : audio();
  if (!c) return;
  const t = c.currentTime, sip = (at: number) => { noise(c, at, 0.35, 700, 0.25); tone(c, at, "sine", 260, 200, 0.3, 0.05); };
  const fizz = (at: number, dur: number) => { for (let i = 0; i < 26; i++) { const f = 3000 + Math.random() * 4000; tone(c, at + Math.random() * dur, "sine", f, f * 1.1, 0.03, 0.025); } };
  const powerUp = (at: number, top: number) => { tone(c, at, "triangle", 300, top, 0.5, 0.08); tone(c, at + 0.45, "sine", top, top, 0.5, 0.06); };
  switch (drink) {
    case "tea": [0, 0.12].forEach((d) => tone(c, t + d, "sine", 3200, 3150, 0.25, 0.05)); sip(t + 0.4); powerUp(t + 0.9, 880); break;
    case "coffee": tone(c, t, "sine", 2900, 2850, 0.3, 0.04); sip(t + 0.25); sip(t + 0.7); tone(c, t + 1.1, "triangle", 220, 180, 0.6, 0.06); powerUp(t + 1.2, 1100); break;
    case "nescafe": for (let i = 0; i < 4; i++) tone(c, t + i * 0.1, "sine", 3000 + i * 150, 2950, 0.12, 0.04); sip(t + 0.5); powerUp(t + 0.95, 1320); sparkle(c, t + 1.2, 8, 0.5); break;
    case "redbull": noise(c, t, 0.18, 5000, 0.5); noise(c, t + 0.05, 0.4, 2500, 0.2); fizz(t + 0.1, 0.9); sip(t + 0.7); for (let i = 0; i < 4; i++) tone(c, t + 1.1 + i * 0.07, "square", 2600, 700, 0.06, 0.04); powerUp(t + 1.15, 1760); break;
    case "monster": noise(c, t, 0.2, 4200, 0.55); tone(c, t, "square", 900, 300, 0.08, 0.06); fizz(t + 0.1, 1); sip(t + 0.6); tone(c, t + 1.05, "sawtooth", 90, 60, 0.8, 0.12); tone(c, t + 1.05, "sawtooth", 135, 80, 0.8, 0.08); noise(c, t + 1.05, 0.7, 250, 0.35); powerUp(t + 1.3, 2093); sparkle(c, t + 1.5, 16, 0.8); break;
  }
}
// Pills earned: a little rattle of tablets, then a bright shimmering chord.
export function playPills() {
  const c = isMuted() ? undefined : audio();
  if (!c) return;
  const t = c.currentTime;
  for (let i = 0; i < 7; i++) { const f = 2600 + Math.random() * 1800; tone(c, t + i * 0.045 + Math.random() * 0.02, "square", f, f * 0.8, 0.03, 0.025); }
  notes(c, t + 0.35, [880, 1109, 1319, 1760], 0.07, "sine", 0.9, 0.08);
  tone(c, t + 0.35, "triangle", 440, 440, 1.1, 0.04);
  sparkle(c, t + 0.5, 14, 0.9);
}
// Coins earned: a cascade of coin clinks, then a warm bell.
export function playCoins() {
  const c = isMuted() ? undefined : audio();
  if (!c) return;
  const t = c.currentTime;
  for (let i = 0; i < 6; i++) { const f = 1900 + (i % 3) * 420; tone(c, t + i * 0.06, "triangle", f, f * 1.01, 0.18, 0.05); tone(c, t + i * 0.06, "sine", f * 2.7, f * 2.7, 0.12, 0.02); }
  notes(c, t + 0.4, [659, 988, 1319], 0.08, "triangle", 0.9, 0.08);
  sparkle(c, t + 0.5, 10, 0.8);
}
