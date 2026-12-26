// The limits here follow src/cloud/pace.ts.
// Counts the Supabase requests of one open tab in a real browser, so the free plan's 5 GB a month keeps lasting.
// Skipped with a message when Playwright cannot start Chromium. Supabase is faked; nothing leaves this computer.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

let browser;
try { browser = await (await import("playwright")).chromium.launch({ executablePath: process.env.MEDQUEST_BROWSER || undefined }); } catch {}
if (!browser) { console.log("cloud-traffic: skipped (no Chromium)."); process.exit(0); }

process.env.VITE_SUPABASE_URL = "https://db.supabase.co"; process.env.VITE_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
const { build, preview } = await import("vite");
const root = process.env.APP_ROOT ?? fileURLToPath(new URL("..", import.meta.url)), dir = mkdtempSync(join(tmpdir(), "medquest-traffic-")); // APP_ROOT: count another checkout
let server;
try {
  await build({ root, logLevel: "silent", build: { outDir: dir, emptyOutDir: true } });
  server = await preview({ root, logLevel: "silent", build: { outDir: dir }, preview: { port: 0, host: "127.0.0.1" } });
  const base = server.resolvedUrls.local[0], user = "00000000-0000-4000-8000-000000000001";
  const context = await browser.newContext(), page = await context.newPage(), log = [], sockets = [];
  const row = { student_no: 1, full_name: "Test Student", gender: "male", academic_year: 3, university: null, specialization: null, avatar: { gender: "male" }, created_at: "2026-01-01", is_admin: false };
  const token = { access_token: "a.b.c", refresh_token: "r", token_type: "bearer", expires_in: 1e6, expires_at: Math.floor(Date.now() / 1000) + 1e6, user: { id: user, email: "t@example.com", aud: "authenticated", app_metadata: {}, user_metadata: {} } };
  const room = { code: 1234, name: "Quiet room", friends_only: true, theme: "library", i_am_host: true, server_now: new Date().toISOString(), focus_minutes: 25, break_minutes: 5, rounds: 4, timer_start: null, timer_paused: null, timer_kind: null, timer_done: 0, timer_expires: null };
  const me = { id: user, ...row, host: true, me: true, status: "focus", items: [], online: true, level: 1, today_minutes: 0 }, mate = { ...me, id: user.replace(/1$/, "2"), full_name: "Room Mate", host: false, me: false };
  const none = { kind: "none", qty: 0, saved: 0, expires: null, minutes: 0, rolled: false, drop_kind: null, streak: 0, week_minutes: 0, chance: 0 };
  let requests = 0, prizes = [], hospital = null; // the saved row, as the database keeps it
  await context.route("https://db.supabase.co/**", (route) => {
    const url = route.request().url(), method = route.request().method(), headers = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*" };
    if (method === "OPTIONS") return route.fulfill({ status: 200, headers });
    const name = new URL(url).pathname.replace(/^\/rest\/v1\/(rpc\/)?/, "");
    log.push(`${method} ${name}`);
    if (name === "hospitals" && method !== "GET") hospital = { state: null, care: null, ...hospital, ...JSON.parse(route.request().postData()) };
    const answers = { profiles: row, progress_epoch: null, coins_sync: 0, hospitals: hospital, my_room: [room], room_people: [me, mate], my_timers: [none],
      room_beat: name === "room_beat" ? prizes.splice(0) : [],
      pulse: { requests, teams: [], duels: [], rooms: [], decks: [] }, room_state: { room, people: [me, mate], timers: [none] } };
    return route.fulfill({ status: 200, headers, contentType: "application/json", body: JSON.stringify(name in answers ? answers[name] : []) });
  });
  await context.routeWebSocket(/db\.supabase\.co/, (ws) => { // accepts every join, so pokes can be sent to the page
    ws.onMessage((m) => { const [join, ref, topic, event] = JSON.parse(m); if (event === "phx_join") sockets.push({ ws, topic }); ws.send(JSON.stringify([join, ref, topic, "phx_reply", { status: "ok", response: { postgres_changes: [] } }])); });
  });
  await context.addInitScript(([k, v]) => { localStorage.setItem(k, v); localStorage.setItem("medquest.tour.v1", '{"done":true}'); }, ["sb-db-auth-token", JSON.stringify(token)]);
  await page.clock.install();
  const settle = () => new Promise((r) => setTimeout(r, 150));
  const minutes = async (n) => { for (let i = 0; i < n * 4; i++) { await page.clock.runFor(15_000); await settle(); } };
  const count = async (n) => { log.length = 0; await minutes(n); const by = {}; for (const l of log) by[l] = (by[l] ?? 0) + 1; return { total: log.length, by }; };
  const poke = (event) => { const { ws, topic } = sockets.at(-1); ws.send(JSON.stringify([null, null, topic, "broadcast", { type: "broadcast", event, payload: {} }])); };

  await page.goto(base);
  await minutes(2);
  const idle = await count(15);
  console.log("cloud-traffic: open tab, 15 min:", idle.total, idle.by);
  if (process.env.APP_ROOT === undefined) {
    assert.ok(idle.total <= 22, "an idle tab stays under 22 requests in 15 minutes");

    // Progress still reaches the account within a minute, once.
    await page.evaluate(() => localStorage.setItem("medquest.answers.v1", JSON.stringify({ total: 7, correct: 5 })));
    const saved = await count(3);
    assert.equal(saved.by["POST player_daily"], 1, "new progress is saved once");
    // A friend's action shows at once, not on the next timer.
    log.length = 0; requests = 1; poke("poke"); await settle();
    assert.deepEqual(log, ["POST pulse"], "a poke asks for the news at once");
  }

  await page.evaluate(() => { location.hash = "#study-room"; });
  await page.clock.runFor(1000); await settle();
  await page.getByRole("heading", { name: /Quiet room/ }).waitFor();
  await minutes(1);
  const inRoom = await count(15);
  console.log("cloud-traffic: in a study room, 15 min:", inRoom.total, inRoom.by);
  if (process.env.APP_ROOT === undefined) {
    assert.ok(inRoom.total <= 240, "a study room stays under 240 requests in 15 minutes");
    log.length = 0; poke("room"); await settle();
    assert.deepEqual(log, ["POST room_state"], "a change by a room mate shows at once");
    // A prize comes with whichever beat asks first, also the one sent by the Break button.
    prizes = ["potion"]; await page.locator("[data-study-room]").getByRole("radio", { name: "On break" }).click({ timeout: 5000 }); await settle();
    assert.equal(await page.evaluate(() => localStorage.getItem("medquest.room.potions")), "1", "the prize is kept");
  }
  console.log("cloud-traffic: passed");
} finally {
  await browser.close();
  server?.httpServer.close();
  rmSync(dir, { recursive: true, force: true });
}
process.exit(0);
