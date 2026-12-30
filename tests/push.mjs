// Reminders that reach a closed app: what is planned, how it is locked for the device, and when the server sends it.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
registerHooks({ resolve: (s, c, next) => next(/^\.\.?\/.*\/?[a-zA-Z]+$/.test(s) && !s.endsWith(".ts") && c.parentURL?.includes("/worker/") ? s + ".ts" : s, c) });
const { b64, encrypt, Notes, readDevice, unb64 } = await import("../worker/notes.ts");
const worker = (await import("../worker/index.ts")).default;
const { upcoming } = await import("../src/notify/jobs.ts");

const tr = (s) => s, reminder = { on: true, time: "", sound: true }, none = { plans: [], samples: [], planAt: "", cards: [], reminder, run: null, breakEnd: 0 };
const clock = (d, h, m = 0) => new Date(2026, 11, d, h, m);

test("what is planned", () => {
  assert.deepEqual(upcoming(none, tr, clock(22, 8)), []);
  const session = { id: "a", subject: "OBG", topic: "Fetus", minutes: 25 };
  assert.deepEqual(upcoming({ ...none, run: { session, end: +clock(22, 8, 25) } }, tr, clock(22, 8)).map((j) => [j.tag, j.at]), [["lab-timer", +clock(22, 8, 25)]]);
  assert.deepEqual(upcoming({ ...none, run: { session, left: 60_000 } }, tr, clock(22, 8)), []); // paused: no end to tell
  assert.deepEqual(upcoming({ ...none, breakEnd: +clock(22, 8, 20) }, tr, clock(22, 8)).map((j) => [j.tag, j.at, j.title]), [["lab-timer", +clock(22, 8, 20), "Break over"]]);
  const card = (due) => ({ subject: "Medicine::Heart", lecture: "L", due: +due });
  const cards = upcoming({ ...none, cards: [card(clock(22, 7)), card(clock(23, 7))] }, tr, clock(22, 8));
  assert.deepEqual([cards.length, cards[0].at, cards[0].title, cards[1].title, cards[0].body], [7, +clock(22, 9), "1 card to review", "2 cards to review", "Heart (1)"]);
  assert.equal(upcoming({ ...none, cards: [card(clock(22, 7))], reminder: { ...reminder, on: false } }, tr, clock(22, 8)).length, 0);
  const task = (id, day, done = false) => ({ id, topicId: "x", day, kind: "study", minutes: 30, done });
  const plans = [{ id: "P", exam: "OBG", examDate: "2026-12-30", start: "2026-12-20", dailyMinutes: 60, offDays: [], revisionShare: 0, mode: "auto", topics: [{ id: "x", title: "Fetus", minutes: 90 }], tasks: [task("1", "2026-12-22", true), task("2", "2026-12-23"), task("3", "2026-12-25")] }];
  const plan = upcoming({ ...none, plans, planAt: "18:30" }, tr, clock(22, 8));
  assert.deepEqual(plan.map((j) => j.at), [+clock(23, 18, 30), +clock(25, 18, 30)]); // today is done, the 24th is empty
  assert.deepEqual([plan[0].title, plan[0].body], ["Study Plan: OBG", "Today: 1 tasks, 30 min"]);
  assert.equal(upcoming({ ...none, plans }, tr, clock(22, 8)).length, 0); // no time chosen
});

// The device's side of RFC 8291, checked below against the RFC's own example.
const hkdf = async (salt, secret, info, n) => new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, await crypto.subtle.importKey("raw", secret, "HKDF", false, ["deriveBits"]), n * 8));
async function open(message, jwk, pub, auth) {
  const text = new TextEncoder(), ec = { name: "ECDH", namedCurve: "P-256" }, salt = message.slice(0, 16), theirs = message.slice(21, 21 + message[20]);
  const shared = await crypto.subtle.deriveBits({ name: "ECDH", public: await crypto.subtle.importKey("raw", theirs, ec, false, []) }, await crypto.subtle.importKey("jwk", jwk, ec, false, ["deriveBits"]), 256);
  const secret = await hkdf(auth, shared, Buffer.concat([text.encode("WebPush: info\0"), pub, theirs]), 32);
  const key = await crypto.subtle.importKey("raw", await hkdf(salt, secret, text.encode("Content-Encoding: aes128gcm\0"), 16), "AES-GCM", false, ["decrypt"]);
  const plain = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: await hkdf(salt, secret, text.encode("Content-Encoding: nonce\0"), 12) }, key, message.slice(21 + message[20])));
  assert.equal(plain.at(-1), 2);
  return new TextDecoder().decode(plain.slice(0, -1));
}
test("the message opens only with the device's key", async () => {
  const pub = unb64("BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4"), auth = unb64("BTBZMqHH6r4Tts7J_aSIgg");
  const jwk = { kty: "EC", crv: "P-256", d: "q1dXpw3UpT5VOmu_cf_v6ih07Aems3njxI-JWgLcM94", x: b64(pub.slice(1, 33)), y: b64(pub.slice(33)) };
  const rfc = unb64("DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN");
  assert.equal(await open(rfc, jwk, pub, auth), "When I grow up, I want to be a watermelon");
  const sub = { endpoint: "https://web.push.apple.com/x", keys: { p256dh: b64(pub), auth: b64(auth) } };
  assert.equal(await open(await encrypt("مراجعة 🫀", sub), jwk, pub, auth), "مراجعة 🫀");
});

const pub = b64(await crypto.subtle.exportKey("raw", (await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"])).publicKey));
const device = (n, jobs) => JSON.stringify({ sub: { endpoint: "https://web.push.apple.com/" + n, keys: { p256dh: pub, auth: b64(new Uint8Array(16)) } }, jobs });
const job = (at, tag = "plan") => ({ at, tag, title: "t", body: "b", hash: "#study-plan" });
test("only real push services and sane reminders are taken", () => {
  const now = Date.now(), swap = (url) => device("a", []).replace("https://web.push.apple.com/a", url);
  assert.equal(readDevice(device("a", [job(now + 1000), job(now - 1e6), job(now + 1e12)])).jobs.length, 1);
  for (const url of ["https://evil.test/", "http://web.push.apple.com/a", "https://evilpush.apple.com.test/", "https://notpush.apple.com/", "https://localhost/"]) assert.equal(readDevice(swap(url)), null, url);
  assert.ok(readDevice(swap("https://fcm.googleapis.com/fcm/send/a")));
  assert.equal(readDevice(device("a", [{ ...job(now), hash: "https://evil.test" }])), null);
  assert.equal(readDevice(device("a", Array(31).fill(job(now)))), null);
  assert.equal(readDevice("{"), null);
});

function space() { // one object store per name, as Cloudflare keeps them
  const objects = new Map(), env = {};
  env.NOTES = { idFromName: (n) => n, get: (n) => {
    if (!objects.has(n)) { const kept = new Map(), storage = { alarm: null, get: async (k) => structuredClone(kept.get(k)), put: async (k, v) => void kept.set(k, structuredClone(v)), setAlarm: async (t) => { storage.alarm = t; }, deleteAlarm: async () => { storage.alarm = null; } }; objects.set(n, { storage, notes: new Notes({ storage }, env) }); }
    return { fetch: (u, i) => objects.get(n).notes.fetch(new Request(u, i)) };
  } };
  return { env, objects };
}
test("sent on time, kept while the service is busy, forgotten when the device is gone", async () => {
  const { env, objects } = space(), full = { ...env, ASSETS: { fetch: async () => new Response("page") }, SUPABASE_URL: "https://db.test", SUPABASE_PUBLISHABLE_KEY: "p" }, sent = [];
  let push = 201;
  const real = globalThis.fetch;
  globalThis.fetch = async (u, i) => { if (String(u).startsWith("https://db.test")) return i.headers.Authorization === "Bearer good" ? Response.json({ id: "S" }) : new Response("", { status: 401 }); sent.push([String(u), i]); return new Response(null, { status: push }); };
  const post = (body, token = "good") => worker.fetch(new Request("https://x.workers.dev/api/notes", { method: "POST", body, headers: { Authorization: "Bearer " + token } }), full);
  const { key } = await (await worker.fetch(new Request("https://x.workers.dev/api/notes"), full)).json();
  assert.equal(unb64(key).length, 65);
  assert.equal((await post(device("a", []), "bad")).status, 401);
  assert.equal((await post("{}")).status, 400);
  const now = Date.now(), soon = now + 60_000;
  assert.equal((await post(device("a", [job(now - 1000), job(soon, "cards")]))).status, 200);
  const { storage, notes } = objects.get("student S");
  assert.equal(storage.alarm, now - 1000);
  push = 503; await notes.alarm();
  assert.equal((await storage.get("devices"))[0].jobs.length, 2); // busy: kept, and not at once again
  assert.ok(storage.alarm >= now + 59_000);
  push = 201; await notes.alarm();
  assert.deepEqual((await storage.get("devices"))[0].jobs.map((j) => j.tag), ["cards"]);
  assert.equal(storage.alarm >= soon, true);
  // The signature is the site's own, for this push service.
  const [, token, k] = sent.at(-1)[1].headers.Authorization.match(/^vapid t=(.+), k=(.+)$/), [h, p, s] = token.split(".");
  assert.equal(k, key);
  assert.equal(JSON.parse(Buffer.from(p, "base64url")).aud, "https://web.push.apple.com");
  assert.ok(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, await crypto.subtle.importKey("raw", unb64(key), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]), unb64(s), new TextEncoder().encode(h + "." + p)));
  // A new list replaces the old one; an empty one stops the clock.
  await post(device("a", [])); assert.equal(storage.alarm, null);
  await post(device("a", [job(now - 1000)])); push = 410; await notes.alarm();
  assert.deepEqual(await storage.get("devices"), []);
  for (const n of "bcdefg") await post(device(n, []));
  assert.equal((await storage.get("devices")).length, 5);
  assert.equal((await worker.fetch(new Request("https://x.workers.dev/api/notes"), { ...full, NOTES: undefined })).status, 501);
  globalThis.fetch = real;
});

test("a plan made on one device rings on the others too, once each", async () => {
  const { env, objects } = space(), sent = [], real = globalThis.fetch, now = Date.now();
  let busy = "";
  globalThis.fetch = async (u) => { const n = String(u).split("/").pop(); sent.push(n); return new Response(null, { status: n === busy ? 503 : n === "old" ? 410 : 201 }); };
  const post = (n, jobs) => env.NOTES.get("student S").fetch("https://notes/", { method: "POST", body: device(n, jobs) });
  const ring = async () => { sent.length = 0; await objects.get("student S").notes.alarm(); return sent.toSorted(); };
  await post("ipad", [job(now - 1000)]); await post("phone", []);
  assert.deepEqual(await ring(), ["ipad", "phone"]);
  await post("ipad", [job(now - 1000)]); await post("phone", [job(now - 1000)]); // both already know the plan
  assert.deepEqual(await ring(), ["ipad", "phone"]);
  await post("ipad", [job(now - 1000)]); await post("phone", [job(now + 3_600_000)]); // the phone has its own, a bit later
  assert.deepEqual(await ring(), ["ipad"]);
  await post("phone", []); await post("ipad", [job(now - 1000, "lab-timer")]);
  assert.deepEqual(await ring(), ["ipad"]);
  busy = "ipad"; await post("ipad", [job(now - 1000)]); await post("old", []);
  assert.deepEqual(await ring(), ["ipad", "old", "phone"]);
  busy = ""; assert.deepEqual(await ring(), ["ipad"]); // the retry does not ring the phone again
  assert.deepEqual((await objects.get("student S").storage.get("devices")).map((d) => d.sub.endpoint.split("/").pop()).toSorted(), ["ipad", "phone"]); // the removed one is forgotten
  globalThis.fetch = real;
});
