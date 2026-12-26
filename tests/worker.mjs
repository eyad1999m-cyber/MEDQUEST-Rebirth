import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
// The Worker's imports have no file extension (the bundler adds it).
registerHooks({ resolve: (s, c, next) => next(/^\.\.?\/.*\/?[a-zA-Z]+$/.test(s) && !s.endsWith(".ts") && c.parentURL?.includes("/worker/") ? s + ".ts" : s, c) });
const worker = (await import("../worker/index.ts")).default;
const env = { ASSETS: { fetch: async () => new Response("page") }, GEMINI_API_KEY: "k", SUPABASE_URL: "https://db.test", SUPABASE_PUBLISHABLE_KEY: "p" };
const ask = () => worker.fetch(new Request("https://x.workers.dev/api/professor", { method: "POST", headers: { Authorization: "Bearer t" }, body: '{"system":"s","prompt":"p"}' }), env);
let gemini = 0;
const db = (id, limit) => { globalThis.fetch = async (u) => {
  u = String(u);
  if (u.endsWith("/auth/v1/user")) return Response.json({ id });
  if (u.endsWith("/rpc/professor_ok")) return limit();
  gemini++; return Response.json({ candidates: [{ content: { parts: [{ text: "ok" }] } }] });
}; };

test("http goes to https, https and localhost are served", async () => {
  const r = await worker.fetch(new Request("http://x.workers.dev/?play=desk-rush"), env);
  assert.equal(r.status, 301);
  assert.equal(r.headers.get("location"), "https://x.workers.dev/?play=desk-rush");
  assert.equal((await worker.fetch(new Request("https://x.workers.dev/"), env)).status, 200);
  assert.equal((await worker.fetch(new Request("http://localhost:8787/"), env)).status, 200);
});
test("the database limit stops the call before Gemini", async () => {
  db("a", () => Response.json(false)); gemini = 0;
  assert.equal((await ask()).status, 429);
  assert.equal(gemini, 0);
});
test("allowed, or limit function missing: the professor answers", async () => {
  db("b", () => Response.json(true));
  assert.equal((await ask()).status, 200);
  db("b", () => Response.json({ message: "no function" }, { status: 404 }));
  assert.equal((await ask()).status, 200);
});
