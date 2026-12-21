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

// Busy: straight to the lighter model (no waiting on the busy one).
let { r, models } = await run([503, 200]);
assert.equal(r.status, 200);
assert.deepEqual(models, ["main", "gemini-flash-lite-latest"]);

// Busy every time: the lighter model once more after a second, then a friendly 503.
({ r, models } = await run([503, 503, 503]));
assert.equal(r.status, 503);
assert.deepEqual(models, ["main", "gemini-flash-lite-latest", "gemini-flash-lite-latest"]);
assert.match(r.body.error, /Gemini/);

// Quota spent: straight to the lighter model.
({ r, models } = await run([429, 200]));
assert.equal(r.status, 200);
assert.deepEqual(models, ["main", "gemini-flash-lite-latest"]);

// Scanned-page areas: images go to Gemini as inline JPEGs before the text; junk is refused.
let sent;
globalThis.fetch = async (_url, init) => { sent = JSON.parse(init.body); return new Response(JSON.stringify(ok), { status: 200 }); };
r = await professor(JSON.stringify({ system: "s", prompt: "p", images: ["QUJD"] }), "k");
assert.equal(r.status, 200);
assert.deepEqual(sent.contents[0].parts, [{ inlineData: { mimeType: "image/jpeg", data: "QUJD" } }, { text: "p" }]);
assert.equal((await professor(JSON.stringify({ system: "s", prompt: "p", images: ["<script>"] }), "k")).status, 400);
assert.equal((await professor(JSON.stringify({ system: "s", prompt: "p", images: Array(5).fill("QUJD") }), "k")).status, 400);

console.log("professor ok");
