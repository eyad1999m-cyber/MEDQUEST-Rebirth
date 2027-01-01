// One account, two browsers: what was set up on the first shows on the second, and an emptier device never wins.
// Skipped with a message when Playwright cannot start Chromium. Supabase is faked; nothing leaves this computer.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

let browser;
try { browser = await (await import("playwright")).chromium.launch({ executablePath: process.env.MEDQUEST_BROWSER || undefined }); } catch {}
if (!browser) { console.log("two-devices: skipped (no Chromium)."); process.exit(0); }
process.env.VITE_SUPABASE_URL = "https://db.supabase.co"; process.env.VITE_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
const { build, preview } = await import("vite");
const root = fileURLToPath(new URL("..", import.meta.url)), dir = mkdtempSync(join(tmpdir(), "medquest-two-"));
const user = "00000000-0000-4000-8000-000000000001", cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*" };
const rows = new Map(), files = new Map(); let clock = Date.now(), server;
const student = { student_no: 1, full_name: "Test Student", gender: "male", academic_year: 3, university: null, specialization: null, avatar: { gender: "male" }, created_at: "2026-01-01", is_admin: false };
const token = { access_token: "a.b.c", refresh_token: "r", token_type: "bearer", expires_in: 1e6, expires_at: Math.floor(Date.now() / 1000) + 1e6, user: { id: user, email: "t@example.com", aud: "authenticated", app_metadata: {}, user_metadata: {} } };

async function device(keys) {
  const context = await browser.newContext();
  await context.routeWebSocket(/db\.supabase\.co/, () => {});
  await context.route("https://db.supabase.co/**", async (route) => {
    const q = route.request(), url = new URL(q.url()), method = q.method(), json = (body, status = 200) => route.fulfill({ status, headers: cors, contentType: "application/json", body: JSON.stringify(body) });
    if (method === "OPTIONS") return route.fulfill({ status: 200, headers: cors });
    if (url.pathname.startsWith("/storage/v1/object/")) {
      const name = decodeURIComponent(url.pathname.replace("/storage/v1/object/", ""));
      if (method === "POST" || method === "PUT") { files.set(name, q.postDataBuffer()); return json({ Key: name, Id: "1" }); }
      if (method === "DELETE") { const { prefixes } = q.postDataJSON(); prefixes.forEach((p) => files.delete(name + "/" + p)); return json([]); }
      return files.has(name) ? route.fulfill({ status: 200, headers: cors, contentType: "image/jpeg", body: JPEG }) : json({ statusCode: "404", error: "not_found", message: "Object not found" }, 400);
    }
    const name = url.pathname.replace(/^\/rest\/v1\/(rpc\/)?/, "");
    if (name === "study_sync" && method === "POST") { for (const r of q.postDataJSON()) rows.set(r.kind + "\n" + r.id, { ...r, updated_at: new Date(clock += 5).toISOString() }); return json(null, 201); }
    if (name === "study_sync") { const from = Date.parse(url.searchParams.get("updated_at")?.slice(4) ?? 0); return json([...rows.values()].filter((r) => Date.parse(r.updated_at) >= from).sort((a, b) => a.updated_at.localeCompare(b.updated_at))); }
    const answers = { profiles: student, progress_epoch: null, coins_sync: 0, hospitals: null, pulse: { requests: 0, teams: [], duels: [], rooms: [], decks: [] } };
    return json(name in answers ? answers[name] : []);
  });
  await context.addInitScript(([all]) => { if (window !== top || location.protocol === "about:" || localStorage.getItem("ready")) return; localStorage.setItem("ready", "1"); for (const [k, v] of Object.entries(all)) localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v)); },
    [{ "sb-db-auth-token": token, "medquest.tour.v1": { done: true }, ...keys }]);
  const page = await context.newPage(), errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const get = (k) => page.evaluate((k) => localStorage.getItem(k), k), at = async () => JSON.parse(await get("medquest.sync.state.v1") ?? "{}");
  const synced = async (after) => { for (let i = 0; i < 100; i++) { const s = await at(); if (s.at > after) return; if (s.error) throw new Error("sync " + s.error); await new Promise((r) => setTimeout(r, 150)); } throw new Error("no sync"); };
  const visit = async (hash = "") => { const now = Date.now(); await page.goto("about:blank"); await page.goto(base + hash); await synced(now); await page.waitForTimeout(400); };
  const pictures = () => page.evaluate(() => new Promise((ok) => { const q = indexedDB.open("medquest-infographics"); q.onsuccess = () => { const r = q.result.transaction("images").objectStore("images").getAll(); r.onsuccess = () => { q.result.close(); ok(r.result.map((x) => ({ id: x.id, title: x.title, size: x.image.size, type: x.image.type }))); }; }; }));
  return { page, get, visit, synced, pictures, errors };
}
let base, JPEG;
try {
  await build({ root, logLevel: "silent", build: { outDir: dir, emptyOutDir: true } });
  server = await preview({ root, logLevel: "silent", build: { outDir: dir }, preview: { port: 0, host: "127.0.0.1" } });
  base = server.resolvedUrls.local[0];
  const d = new Date(), pad = (n) => String(n).padStart(2, "0"), day = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, loose = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`, soon = `${d.getFullYear() + 1}-12-30`;
  const plan = (a, b) => ({ id: "PL-1", exam: "End", examDate: soon, start: day, dailyMinutes: 60, offDays: [], revisionShare: 0.2, mode: "manual", topics: [{ id: "T-1", title: "GDM", minutes: 20 }], tasks: [{ id: "K-1", topicId: "T-1", day, kind: "study", minutes: 10, done: a }, { id: "K-2", topicId: "T-1", day, kind: "review", minutes: 10, done: b }] });
  const claimed = [`daily:${day}:focus-30`], closed = [`day:${day}:pPL-1`];
  const pad1 = await device({ "medquest.rewards.v1": { xp: 3104, coins: 10, solved: [], boostUntil: 0 }, "medquest.levelseen.v1": "9", "medquest.missions.v1": claimed, "medquest.notices.hidden.v1": closed,
    "medquest.gift.v1": { day: loose, secs: 300, claimed: true }, "medquest.planner.v1": [plan(true, false)], "medquest.ach.v1": { counts: { "missions.claimed": 6 }, claimed: { missions: 1 }, titles: [] } });
  JPEG = Buffer.from(await (await browser.newPage()).evaluate(() => { const c = document.createElement("canvas"); c.width = 60; c.height = 90; c.getContext("2d").fillRect(0, 0, 60, 90); return c.toDataURL("image/jpeg").split(",")[1]; }), "base64");
  await pad1.visit("#infographics");
  // A PNG infographic saved on the first device, as the page stores it.
  await pad1.page.evaluate(async () => { const c = document.createElement("canvas"); c.width = 3000; c.height = 4000; c.getContext("2d").fillText("GDM", 9, 90); const image = await new Promise((r) => c.toBlob(r, "image/png"));
    await new Promise((ok) => { const q = indexedDB.open("medquest-infographics", 1); q.onsuccess = () => { const tx = q.result.transaction("images", "readwrite"); tx.objectStore("images").put({ id: "IG-one", title: "GDM poster", image, added: 1, words: [{ t: "GDM", x: 0, y: 0, w: 1, h: 1 }] }); tx.oncomplete = () => { q.result.close(); ok(); }; }; }); });
  await pad1.visit("#infographics");
  assert.equal(files.size, 1); const row = rows.get("infographic\nIG-one"); assert.ok(row.data.v); assert.equal(row.data.words, undefined);

  // The phone: a little XP of its own, an emptier plan copy, nothing else.
  const phone = await device({ "medquest.rewards.v1": { xp: 30, coins: 0, solved: [], boostUntil: 0 }, "medquest.levelseen.v1": "1" });
  await phone.visit("#infographics");
  assert.equal(await phone.page.locator(".lv-up").count(), 0, "no second level-up card");
  assert.equal(await phone.get("medquest.levelseen.v1"), "9");
  assert.deepEqual(JSON.parse(await phone.get("medquest.missions.v1")), claimed);
  assert.deepEqual(JSON.parse(await phone.get("medquest.notices.hidden.v1")), closed);
  assert.equal(JSON.parse(await phone.get("medquest.gift.v1")).claimed, true);
  assert.equal(JSON.parse(await phone.get("medquest.ach.v1")).claimed.missions, 1);
  assert.equal(JSON.parse(await phone.get("medquest.planner.v1"))[0].tasks[0].done, true);
  assert.deepEqual((await phone.pictures()).map((p) => [p.id, p.title, p.type]), [["IG-one", "GDM poster", "image/jpeg"]]);
  assert.equal(await phone.page.locator(".ig-gallery li").count(), 1, "the page shows it without a reload");

  // Both change the plan before hearing from each other: every tick stays, on both.
  const tick = (dev, p) => dev.page.evaluate((p) => localStorage.setItem("medquest.planner.v1", p), JSON.stringify([p]));
  await tick(pad1, { ...plan(true, false), exam: "End of year" }); await pad1.visit();
  await tick(phone, plan(true, true)); await phone.visit(); await pad1.visit(); await phone.visit();
  for (const dev of [pad1, phone]) assert.deepEqual(JSON.parse(await dev.get("medquest.planner.v1"))[0].tasks.map((t) => !!t.done), [true, true]);

  const before = JSON.stringify([...rows]), sent = files.size;
  await pad1.visit(); await phone.visit(); await pad1.visit();
  assert.equal(JSON.stringify([...rows]), before, "nothing changed, nothing sent"); assert.equal(files.size, sent);
  assert.ok((await pad1.pictures())[0].type === "image/png", "the device that made it keeps its own picture");

  // Deleted on the phone: gone on the other device and from the bucket.
  phone.page.on("dialog", (x) => x.accept());
  await phone.visit("#infographics"); await phone.page.locator(".ig-remove").click(); await phone.page.waitForTimeout(300);
  await phone.visit(); await pad1.visit();
  assert.equal((await pad1.pictures()).length, 0); assert.equal(files.size, 0);
  assert.deepEqual([...pad1.errors, ...phone.errors], []);
  console.log("two devices ok");
} finally { await browser.close(); await server?.close?.(); rmSync(dir, { recursive: true, force: true }); }
