// Notifications that reach a phone or tablet while MEDQUEST is closed (Web Push).
// The device sends its next reminders here; one Durable Object per student keeps them and wakes up at each one's time.
// A single extra object ("keys") makes the site's signing key once and keeps it, so there is no secret to set by hand.
export type Job = { at: number; tag: string; title: string; body: string; hash: string; shared?: boolean }; // shared: the other devices already have it
export type Sub = { endpoint: string; keys: { p256dh: string; auth: string } };
type Device = { sub: Sub; jobs: Job[] };
type KeyPair = { publicKey: string; jwk: JsonWebKey };
interface Storage {
  get<T>(key: string): Promise<T | undefined>;
  put(key: string, value: unknown): Promise<void>;
  setAlarm(at: number): Promise<void>;
  deleteAlarm(): Promise<void>;
}
interface Stub { fetch(url: string, init?: RequestInit): Promise<Response> }
export interface Namespace { idFromName(name: string): unknown; get(id: unknown): Stub }

const DEVICES = 5, JOBS = 30, LATE = 15 * 60_000, AHEAD = 9 * 86_400_000;
// Only real push services: the address comes from the browser, and this server sends to it.
const HOSTS = /(^|\.)(push\.apple\.com|googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;

// The student's own reminders reach all their devices, so a plan made on the tablet also rings on the phone. A timer belongs to the device it runs on.
const SHARED = ["plan", "cards"], NEAR = 12 * 3_600_000;

const enc = new TextEncoder();
export const b64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
export const unb64 = (s: string) => Uint8Array.from(atob(s.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0));
const join = (...parts: Uint8Array[]) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; };
const hkdf = async (salt: Uint8Array, secret: Uint8Array, info: Uint8Array, bytes: number) =>
  new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: salt as BufferSource, info: info as BufferSource }, await crypto.subtle.importKey("raw", secret as BufferSource, "HKDF", false, ["deriveBits"]), bytes * 8));

/** Locks a message so that only this device can read it (RFC 8291, one aes128gcm record). */
export async function encrypt(text: string, sub: Sub): Promise<Uint8Array> {
  const theirs = unb64(sub.keys.p256dh), ec = { name: "ECDH", namedCurve: "P-256" };
  const pair = (await crypto.subtle.generateKey(ec, true, ["deriveBits"])) as CryptoKeyPair;
  const ours = new Uint8Array((await crypto.subtle.exportKey("raw", pair.publicKey)) as ArrayBuffer);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: await crypto.subtle.importKey("raw", theirs as BufferSource, ec, false, []) }, pair.privateKey, 256));
  const secret = await hkdf(unb64(sub.keys.auth), shared, join(enc.encode("WebPush: info\0"), theirs, ours), 32), salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", (await hkdf(salt, secret, enc.encode("Content-Encoding: aes128gcm\0"), 16)) as BufferSource, "AES-GCM", false, ["encrypt"]);
  const iv = await hkdf(salt, secret, enc.encode("Content-Encoding: nonce\0"), 12);
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv as BufferSource }, key, join(enc.encode(text), Uint8Array.of(2)) as BufferSource));
  return join(salt, Uint8Array.of(0, 0, 16, 0, ours.length), ours, sealed);
}

/** Proves to the push service that the message comes from this site (VAPID, RFC 8292). */
export async function signed(endpoint: string, pair: KeyPair, contact: string, now = Date.now()) {
  const part = (o: object) => b64(enc.encode(JSON.stringify(o)));
  const text = part({ typ: "JWT", alg: "ES256" }) + "." + part({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: contact });
  const key = await crypto.subtle.importKey("jwk", pair.jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  return `vapid t=${text}.${b64(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(text)))}, k=${pair.publicKey}`;
}

/** What the device sent, or null when it is not a real subscription with sane reminders. */
export function readDevice(raw: string, now = Date.now()): Device | null {
  try {
    const { sub, jobs } = JSON.parse(raw), u = new URL(sub.endpoint), str = (s: unknown, max: number) => typeof s === "string" && s.length <= max;
    if (u.protocol !== "https:" || u.port || !HOSTS.test(u.hostname) || sub.endpoint.length > 1000) return null;
    if (unb64(sub.keys.p256dh).length !== 65 || unb64(sub.keys.auth).length !== 16 || !Array.isArray(jobs) || jobs.length > JOBS) return null;
    if (!jobs.every((j) => Number.isFinite(j?.at) && str(j.tag, 40) && str(j.title, 200) && str(j.body, 400) && str(j.hash, 60) && /^#[a-z-]*$/.test(j.hash))) return null;
    return { sub: { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } },
      jobs: jobs.filter((j) => j.at > now - 60_000 && j.at < now + AHEAD).map(({ at, tag, title, body, hash }) => ({ at, tag, title, body, hash })) };
  } catch { return null; }
}

export class Notes {
  storage: Storage;
  env: { NOTES: Namespace };
  constructor(state: { storage: Storage }, env: { NOTES: Namespace }) { this.storage = state.storage; this.env = env; }

  /** Reached only from worker/index.ts, never from outside. GET = the key pair (the "keys" object); POST = one device's reminders. */
  async fetch(req: Request): Promise<Response> {
    if (req.method === "GET") return Response.json(await this.pair());
    const device = readDevice(await req.text());
    if (!device) return Response.json({ error: "Bad reminders." }, { status: 400 });
    const others = (await this.devices()).filter((d) => d.sub.endpoint !== device.sub.endpoint);
    await this.save([...others, device].slice(-DEVICES)); // the device used longest ago makes room
    return Response.json({ ok: true });
  }

  async alarm() {
    const now = Date.now(), devices = await this.devices(), done = new Set<string>(), shared = new Set<string>(), gone = new Set<string>(), id = (d: Device, j: Job) => d.sub.endpoint + " " + j.at + " " + j.tag;
    // A device with a reminder of its own of that kind around that time gets only that one, so nothing arrives twice.
    const others = (d: Device, j: Job) => (SHARED.includes(j.tag) ? devices.filter((o) => o !== d && !o.jobs.some((x) => x.tag === j.tag && Math.abs(x.at - j.at) < NEAR)) : []);
    const told = new Set<string>();
    const pair = (await (await this.env.NOTES.get(this.env.NOTES.idFromName("keys")).fetch("https://notes/")).json()) as KeyPair;
    await Promise.all(devices.flatMap((d) => d.jobs.filter((j) => j.at <= now).map(async (j) => {
      // shortcut: the other devices get one try, without the retries below; keep a list per device if students miss some.
      const more = others(d, j).filter((o) => !j.shared && !told.has(o.sub.endpoint + j.tag));
      more.forEach((o) => told.add(o.sub.endpoint + j.tag));
      const copies = Promise.all(more.map(async (o) => { const s = await this.send(o.sub, j, pair).catch(() => 0); if (s === 404 || s === 410) gone.add(o.sub.endpoint); }));
      const status = await this.send(d.sub, j, pair).catch(() => 0);
      if (status === 404 || status === 410) gone.add(d.sub.endpoint); // the student removed the app or its permission
      // Busy or unreachable: again in a minute, for a quarter of an hour. Any other refusal would only repeat.
      else if (!(status === 0 || status === 429 || status >= 500) || now - j.at > LATE) done.add(id(d, j));
      if (!done.has(id(d, j))) shared.add(id(d, j)); // tried again for this device only
      await copies;
      if (status < 200 || status > 299) console.warn("push refused", new URL(d.sub.endpoint).hostname, status);
    })));
    // Read again: the device may have sent a new list meanwhile.
    await this.save((await this.devices()).filter((d) => !gone.has(d.sub.endpoint)).map((d) => ({ ...d, jobs: d.jobs.filter((j) => !done.has(id(d, j))).map((j) => (shared.has(id(d, j)) ? { ...j, shared: true } : j)) })), now + 60_000);
  }

  async send(sub: Sub, { tag, title, body, hash }: Job, pair: KeyPair) {
    const r = await fetch(sub.endpoint, { method: "POST", body: (await encrypt(JSON.stringify({ tag, title, body, hash }), sub)) as BodyInit,
      headers: { Authorization: await signed(sub.endpoint, pair, "https://medquest-rebirth.eyad1999m.workers.dev"), "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: tag === "lab-timer" ? "3600" : "21600", Urgency: "high" } });
    await r.body?.cancel();
    return r.status;
  }

  devices = async () => (await this.storage.get<Device[]>("devices")) ?? [];
  async save(devices: Device[], soonest = 0) {
    await this.storage.put("devices", devices);
    const next = Math.min(...devices.flatMap((d) => d.jobs.map((j) => j.at)));
    if (Number.isFinite(next)) await this.storage.setAlarm(Math.max(next, soonest)); else await this.storage.deleteAlarm();
  }
  async pair() {
    const kept = await this.storage.get<KeyPair>("pair");
    if (kept) return kept;
    const made = (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign"])) as CryptoKeyPair;
    const pair: KeyPair = { publicKey: b64((await crypto.subtle.exportKey("raw", made.publicKey)) as ArrayBuffer), jwk: (await crypto.subtle.exportKey("jwk", made.privateKey)) as JsonWebKey };
    const first = await this.storage.get<KeyPair>("pair"); // two first visits at once: the earlier key stays
    if (first) return first;
    await this.storage.put("pair", pair);
    return pair;
  }
}
