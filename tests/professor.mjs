import assert from "node:assert/strict";
import { professor } from "../worker/professor.ts";

const ok = { candidates: [{ content: { parts: [{ text: "answer" }] } }] };
const body = JSON.stringify({ system: "s", prompt: "p" });
const run = async (statuses) => {
  const models = [];
  globalThis.fetch = async (url) => {
    models.push(decodeURIComponent(url.split("/models/")[1].split(":")[0]));
    const s = statuses.shift();
    return new Response(JSON.stringify(s === 200 ? ok : { error: { message: "busy" } }), { status: s });
  };
  return { r: await professor(body, "k", "main"), models };
};

// Busy, then fine: one retry of the same model.
let { r, models } = await run([503, 200]);
assert.equal(r.status, 200);
assert.deepEqual(models, ["main", "main"]);

// Busy every time: two retries, then the lighter model, then a friendly 503.
({ r, models } = await run([503, 503, 503, 503]));
assert.equal(r.status, 503);
assert.deepEqual(models, ["main", "main", "main", "gemini-flash-lite-latest"]);
assert.match(r.body.error, /Gemini/);

// Quota spent: straight to the lighter model.
({ r, models } = await run([429, 200]));
assert.equal(r.status, 200);
assert.deepEqual(models, ["main", "gemini-flash-lite-latest"]);

console.log("professor ok");
