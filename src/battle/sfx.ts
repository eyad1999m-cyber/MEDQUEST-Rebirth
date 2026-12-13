// Battle sounds, synthesized with Web Audio so no sound files ship.
type Sound = "zap" | "hit" | "throw" | "hurt" | "win" | "lose" | "tick" | "boom" | "right" | "wrong";
let ctx: AudioContext | undefined;
const muteKey = "medquest.battle.muted.v1";
export const isMuted = () => { try { return localStorage.getItem(muteKey) === "1"; } catch { return false; } };
export const setMuted = (m: boolean) => { try { localStorage.setItem(muteKey, m ? "1" : "0"); } catch { /* storage blocked */ } };

function tone(c: AudioContext, t: number, type: OscillatorType, from: number, to: number, dur: number, vol: number) {
  const o = c.createOscillator(), g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t); o.stop(t + dur);
}
function noise(c: AudioContext, t: number, dur: number, freq: number, vol: number) {
  const b = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = b; f.type = "bandpass"; f.frequency.value = freq; f.Q.value = 0.8;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(c.destination);
  s.start(t);
}

export function play(sound: Sound) {
  if (isMuted()) return;
  try { ctx ??= new AudioContext(); void ctx.resume(); } catch { return; }
  const c = ctx, t = c.currentTime;
  switch (sound) {
    case "zap": tone(c, t, "sawtooth", 500, 1600, 0.16, 0.08); tone(c, t, "sine", 900, 2400, 0.2, 0.06); break;
    case "hit": tone(c, t, "sine", 180, 50, 0.22, 0.35); noise(c, t, 0.18, 900, 0.35); tone(c, t + 0.04, "triangle", 420, 160, 0.16, 0.12); break;
    case "throw": tone(c, t, "triangle", 140, 320, 0.18, 0.14); noise(c, t, 0.12, 400, 0.12); break;
    case "hurt": tone(c, t, "square", 380, 110, 0.28, 0.12); noise(c, t, 0.22, 300, 0.4); tone(c, t, "sine", 120, 40, 0.3, 0.3); break;
    case "win": [523, 659, 784, 1047].forEach((f, i) => tone(c, t + i * 0.1, "triangle", f, f, 0.22, 0.12)); break;
    case "tick": tone(c, t, "square", 1800, 1700, 0.03, 0.05); break;
    case "right": tone(c, t, "triangle", 660, 990, 0.12, 0.12); break;
    case "wrong": tone(c, t, "square", 220, 150, 0.2, 0.1); break;
    case "boom": noise(c, t, 0.25, 2500, 0.7); noise(c, t, 2.2, 90, 1); tone(c, t, "sine", 110, 25, 1.8, 0.8); noise(c, t + 0.15, 1.6, 300, 0.45); noise(c, t + 0.4, 1.4, 160, 0.3); break;
    case "lose": [392, 330, 262, 196].forEach((f, i) => tone(c, t + i * 0.14, "triangle", f, f * 0.97, 0.26, 0.11)); break;
  }
}
