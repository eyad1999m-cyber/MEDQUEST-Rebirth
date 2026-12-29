// The sign-in must stay on each device: sign-out ends one device only, and a wrong device clock must not end or keep renewing it.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { deviceClock } from "../src/cloud/deviceClock.ts";

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
/** A server whose clock is `ahead` seconds behind this device's. */
function server(ahead) {
  const calls = [];
  const send = async (input) => {
    const url = String(input.url ?? input);
    calls.push(url);
    if (!url.includes("/token")) return new Response("[]", { status: 200 });
    const now = Math.round(Date.now() / 1000) - ahead;
    return new Response(JSON.stringify({
      access_token: `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: "u", exp: now + 3600 })}.x`, token_type: "bearer",
      expires_in: 3600, expires_at: now + 3600, refresh_token: `r${calls.length}`, user: { id: "u" },
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  return { calls, send, tokens: () => calls.filter((u) => u.includes("/token")).length };
}
const client = (fetch) => createClient("http://x.test", "k", { auth: { autoRefreshToken: false, persistSession: false }, global: { fetch } });

test("a device clock two hours ahead does not renew the session on every request", async () => {
  const plain = server(7200), fixed = server(7200);
  for (const [api, fetch] of [[plain, plain.send], [fixed, deviceClock(fixed.send)]]) {
    const db = client(fetch);
    const { error } = await db.auth.signInWithPassword({ email: "a@b.c", password: "p" });
    assert.equal(error, null);
    for (let i = 0; i < 5; i++) await db.from("t").select();
    assert.equal(api.calls.length - api.tokens(), 5);
  }
  assert.equal(fixed.tokens(), 1);
  assert.ok(plain.tokens() > 5, "without the fix every request renews");
});

test("refused renewals pass through untouched", async () => {
  const refused = new Response(JSON.stringify({ error_code: "refresh_token_not_found" }), { status: 400 });
  assert.equal(await deviceClock(async () => refused)("http://x.test/auth/v1/token"), refused);
});

test("sign-out never ends the account's other devices", () => {
  for (const file of ["Account.tsx", "CardSetup.tsx"]) {
    const calls = readFileSync(new URL(`../src/cloud/${file}`, import.meta.url), "utf8").match(/auth\.signOut\([^)]*\)/g);
    assert.ok(calls?.length);
    for (const call of calls) assert.match(call, /scope: "local"/);
  }
});
