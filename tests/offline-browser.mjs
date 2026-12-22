// Real browser walk of "Use without internet": download, open offline with an expired session, take an update, turn off.
// Skipped with a message when Playwright cannot start Chromium. Supabase is faked; nothing leaves this computer.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

let browser;
try { browser = await (await import("playwright")).chromium.launch({ executablePath: process.env.MEDQUEST_BROWSER || undefined }); } catch {}
if (!browser) { console.log("offline-browser: skipped (no Chromium)."); process.exit(0); }

process.env.VITE_SUPABASE_URL = "https://db.supabase.co"; process.env.VITE_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
const { build } = await import("vite");
const root = fileURLToPath(new URL("..", import.meta.url)), dir = mkdtempSync(join(tmpdir(), "medquest-offline-"));
const types = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2" };
const shots = process.env.SHOTS; // optional folder for screenshots
let server;
try {
  await build({ root, logLevel: "silent", build: { outDir: dir, emptyOutDir: true } });
  // Same answers as the hosted site: security headers on every file, and the page for unknown paths.
  const csp = readFileSync(join(root, "public/_headers"), "utf8").match(/Content-Security-Policy: (.*)/)[1].trim();
  let html = readFileSync(join(dir, "index.html"), "utf8"), broken = "", down = false;
  const list = () => { const l = JSON.parse(readFileSync(join(dir, "offline.json"))); l["index.html"] = [createHash("sha256").update(html).digest("hex"), Buffer.byteLength(html)]; return JSON.stringify(l); };
  server = createServer((req, res) => {
    if (down) return req.socket.destroy();
    const path = decodeURI(req.url.split("?")[0]), file = join(dir, path);
    const page = path === "/" || path === broken || !statSync(file, { throwIfNoEntry: false })?.isFile();
    res.writeHead(200, { "Content-Type": page ? "text/html" : types[extname(path)] ?? "application/octet-stream", "Content-Security-Policy": csp, "Cache-Control": "public, max-age=0, must-revalidate" });
    res.end(page ? html : path === "/offline.json" ? list() : readFileSync(file));
  }).listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  const base = `http://127.0.0.1:${server.address().port}`;

  const user = "00000000-0000-4000-8000-000000000001", context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const row = { student_no: 1, full_name: "Test Student", gender: "male", academic_year: 3, university: null, specialization: null, avatar: { gender: "male" }, created_at: "2026-01-01", is_admin: false };
  let offline = false, epoch = null; const daily = [], doctors = [];
  const token = () => ({ access_token: "a.b.c", refresh_token: "r", token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: user, email: "t@example.com", aud: "authenticated", app_metadata: {}, user_metadata: {} } });
  await context.route("https://db.supabase.co/**", async (route) => {
    if (offline) return route.abort("internetdisconnected");
    const url = route.request().url(), headers = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*" };
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 200, headers });
    if (url.includes("player_daily")) daily.push(JSON.parse(route.request().postData()));
    if (url.includes("/profiles") && route.request().method() === "PATCH" && route.request().postData()?.includes('"avatar"')) doctors.push(route.request().postData());
    const body = url.includes("/token") ? token() : url.includes("/profiles") ? row : url.includes("progress_epoch") ? epoch : [];
    return route.fulfill({ status: 200, headers, contentType: "application/json", body: JSON.stringify(body) });
  });
  await context.addInitScript(([key, value]) => { if (!localStorage.getItem(key)) { localStorage.setItem(key, value); } }, ["sb-db-auth-token", JSON.stringify(token())]);
  const draft = await context.newPage(); await draft.setContent("<h1>The heart has four chambers</h1>");
  const book = await draft.pdf(); await draft.close();
  const page = await context.newPage(), problems = [];
  page.on("console", (m) => { if (/Content Security Policy/.test(m.text())) problems.push(m.text()); });
  const shot = async (name) => { if (shots) await page.screenshot({ path: join(shots, `${name}.png`) }); };
  const cached = (path) => page.evaluate(async (p) => !!(await (await caches.open("medquest.offline.v1")).match(p)), path);
  const net = async (on) => { offline = !on; down = !on; await context.setOffline(!on); };
  // Helper dialogs (tour, legal) are not what this test is about.
  const settings = async () => { await page.goto(`${base}/#settings`); await page.getByRole("heading", { name: "Use without internet" }).waitFor({ timeout: 8000 }); };
  const press = (name) => page.getByRole("button", { name, exact: true }).dispatchEvent("click");

  await settings();
  assert.equal(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length), 0, "nothing is installed until the student asks");
  // One file answers with the page (as a missing file does online): the download must stop, not keep a wrong file.
  broken = "/ocr/eng.traineddata.gz";
  await press("Turn on");
  await page.getByText("The download stopped.").waitFor({ timeout: 20000 });
  assert.equal(await cached("/index.html"), false);
  assert.equal(await cached("/ocr/eng.traineddata.gz"), false);
  broken = "";
  await press("Continue download");
  await page.getByText("Ready. The site opens").waitFor({ timeout: 20000 });
  await page.getByText("Ready. The site opens").scrollIntoViewIfNeeded(); await shot("ready");

  // Offline, with a token that ended hours ago.
  await page.evaluate(() => { const k = "sb-db-auth-token", s = JSON.parse(localStorage.getItem(k)); s.expires_at = 1; localStorage.setItem(k, JSON.stringify(s)); });
  await net(false);
  const started = Date.now();
  await page.goto("about:blank"); await page.goto(`${base}/#dashboard`);
  await page.getByText("No internet. Your progress is saved").waitFor({ timeout: 10000 });
  assert.ok(Date.now() - started < 10000, "opens without waiting for the sign-in server");
  await page.waitForTimeout(1500); await shot("offline-dashboard");
  assert.ok(await page.evaluate(() => [...document.images].filter((i) => i.complete && i.src.startsWith(location.origin)).every((i) => i.naturalWidth > 0)), "pictures are there");
  for (const [hash, text] of [["#game-arena", "Play Desk Rush"], ["#monster-battle", ""], ["#focus-lab", ""], ["#practice", ""], ["#library", ""], ["#my-hospital", ""], ["#bomb-defusal", ""], ["#revenge-mode", ""]]) {
    await page.evaluate((h) => { location.hash = h; }, hash);
    if (text) await page.getByText(text).first().waitFor({ timeout: 10000 });
    await page.waitForTimeout(700);
    assert.equal(await page.getByText("could not load", { exact: false }).count(), 0, `${hash} opens offline`);
  }
  // A book added and read with no internet (the PDF engine and its worker come from the copy).
  await page.evaluate(() => { location.hash = "#library"; });
  await page.locator(".lib-add input[list]").first().fill("Anatomy");
  await page.locator('.lib-add input[type="file"]').first().setInputFiles({ name: "book.pdf", mimeType: "application/pdf", buffer: book });
  await page.locator('.lib-add button[type="submit"]').first().dispatchEvent("click");
  await page.locator("details", { hasText: "Anatomy" }).first().locator("summary").dispatchEvent("click");
  await page.locator(".lib-open").first().dispatchEvent("click");
  await page.locator("canvas").first().waitFor({ timeout: 8000 });
  await page.getByText("The heart has four chambers").first().waitFor({ state: "attached", timeout: 8000 }); await shot("offline-book");
  await page.evaluate(() => { location.hash = "#friends"; });
  await page.getByText("This page needs the internet.").waitFor(); await shot("offline-friends");

  // Progress made offline, then the internet returns: it reaches the account.
  await page.evaluate(() => localStorage.setItem("medquest.rewards.v1", JSON.stringify({ ...JSON.parse(localStorage.getItem("medquest.rewards.v1") ?? "{}"), xp: 777 })));
  const before = daily.length;
  html = html.replace("<title>", "<title>NEW ");
  await net(true);
  await page.waitForFunction(() => !document.querySelector(".offline-note"));
  for (let i = 0; i < 1000 && !daily.slice(before).some((d) => d.xp === 777); i++) await page.waitForTimeout(100);
  assert.ok(daily.slice(before).some((d) => d.xp === 777), "offline XP reached the account");
  // A new version is on the server: online it shows at once, and the copy for offline follows.
  await page.goto("about:blank"); await page.goto(`${base}/#dashboard`);
  assert.match(await page.evaluate(() => document.head.innerHTML), /NEW /, "online never shows the old copy");
  for (let i = 0; i < 200 && !(await page.evaluate(async () => (await (await (await caches.open("medquest.offline.v1")).match("/index.html")).text()).includes("NEW "))); i++) await page.waitForTimeout(100);
  await net(false);
  await page.goto("about:blank"); await page.goto(`${base}/#dashboard`);
  assert.match(await page.evaluate(() => document.head.innerHTML), /NEW /, "the offline copy was updated");
  await net(true);

  // A progress reset runs while this device is offline and opened from the copy: cleared once on reconnect, nothing old is sent.
  await net(false);
  await page.goto("about:blank"); await page.goto(`${base}/#dashboard`);
  await page.getByText("No internet. Your progress is saved").waitFor({ timeout: 10000 });
  await page.evaluate((u) => {
    localStorage.setItem("medquest.rewards.v1", JSON.stringify({ xp: 888 }));
    localStorage.setItem(`medquest.avatar.unsent.v1.${u}`, JSON.stringify({ gender: "male", hair: "old" }));
  }, user);
  const rows = daily.length, sent = doctors.length; let loads = 0;
  page.on("framenavigated", (f) => { if (f === page.mainFrame()) loads++; });
  epoch = "r1";
  await net(true);
  await page.waitForFunction(() => localStorage.getItem("medquest.reset.v2") === "r1", null, { timeout: 75000 });
  await page.waitForTimeout(4000);
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("medquest.rewards.v1") ?? "{}").xp ?? 0), 0);
  assert.ok(!daily.slice(rows).some((d) => d.xp === 888), "old progress is not uploaded");
  assert.ok(!doctors.slice(sent).some((d) => d.includes("old")), "the old doctor is not sent");
  assert.equal(loads, 1, "the reset runs once");
  assert.equal(await page.evaluate(() => localStorage.getItem("medquest.offline.v1")), "1", "the offline switch stays");

  // The same reset on a device that opens online: a cleared one keeps what was earned since, one that never cleared is emptied once.
  const reopen = async (clear) => {
    await page.evaluate((c) => { localStorage.setItem("medquest.rewards.v1", JSON.stringify({ xp: 55 })); if (c) localStorage.removeItem("medquest.reset.v2"); }, clear);
    await page.goto("about:blank"); loads = 0; await page.goto(`${base}/#dashboard`);
    await page.waitForFunction(() => localStorage.getItem("medquest.reset.v2") === "r1");
    await page.waitForTimeout(3000);
    return page.evaluate(() => JSON.parse(localStorage.getItem("medquest.rewards.v1") ?? "{}").xp ?? 0);
  };
  assert.equal(await reopen(false), 55); assert.equal(loads, 1, "no extra reload");
  assert.equal(await reopen(true), 0); assert.equal(loads, 2, "one reload after the clear");
  // The account asks for the doctor again: the card kept here must not skip that step, and nothing overwrites the mark.
  row.avatar = { again: true }; const asked = doctors.length;
  await page.goto("about:blank"); await page.goto(`${base}/#dashboard`);
  await page.getByRole("heading", { name: "Create your student card" }).waitFor({ timeout: 10000 });
  assert.equal(doctors.length, asked);
  row.avatar = { gender: "male" };

  await page.evaluate(() => localStorage.setItem("medquest.lang", "ar"));
  await page.goto("about:blank"); await page.goto(`${base}/#settings`);
  await page.getByRole("heading", { name: "استخدام الموقع بدون نت" }).waitFor({ timeout: 8000 });
  await page.getByRole("heading", { name: "استخدام الموقع بدون نت" }).scrollIntoViewIfNeeded(); await shot("settings-ar");
  await press("اقفل");
  await page.waitForFunction(async () => !(await caches.keys()).length && !(await navigator.serviceWorker.getRegistrations()).length);
  assert.deepEqual(problems, [], "nothing is blocked by the security policy");
  console.log("offline-browser: download, offline open, sync, update and turn off checked.");
} catch (error) {
  if (shots) await browser.contexts()[0]?.pages()[0]?.screenshot({ path: join(shots, "failed.png") });
  throw error;
} finally {
  await browser.close();
  server?.closeAllConnections(); server?.close();
  rmSync(dir, { recursive: true, force: true });
}
