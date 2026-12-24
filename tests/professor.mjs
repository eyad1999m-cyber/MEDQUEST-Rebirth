import assert from "node:assert/strict";
import { professor } from "../worker/professor.ts";
import { professorGuidelines, translateGuidelines } from "../src/tutor/guidelines.ts";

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

// Fast answers start on the light model; when it is busy it is tried once more, then the main model is the spare.
const light = "gemini-flash-lite-latest";
let { r, models } = await run([503, 200]);
assert.equal(r.status, 200);
assert.deepEqual(models, [light, light]);

// Busy every time: the spare once more after a second, then a friendly 503.
({ r, models } = await run([503, 503, 503, 503]));
assert.equal(r.status, 503);
assert.deepEqual(models, [light, light, "main", "main"]);
assert.match(r.body.error, /Gemini/);

// Quota spent: straight to the other model.
({ r, models } = await run([429, 200]));
assert.equal(r.status, 200);
assert.deepEqual(models, [light, "main"]);

// Deep uses the main model first.
globalThis.fetch = async (url) => { models.length = 0; models.push(decodeURIComponent(url.split("/models/")[1].split(":")[0])); return new Response(JSON.stringify(ok), { status: 200 }); };
await professor(JSON.stringify({ system: "s", prompt: "p", deep: true }), "k", "main");
assert.deepEqual(models, ["main"]);

// Scanned-page areas: images go to Gemini as inline JPEGs before the text; junk is refused.
let sent;
globalThis.fetch = async (_url, init) => { sent = JSON.parse(init.body); return new Response(JSON.stringify(ok), { status: 200 }); };
r = await professor(JSON.stringify({ system: "s", prompt: "p", images: ["QUJD"] }), "k");
assert.equal(r.status, 200);
assert.deepEqual(sent.contents[0].parts, [{ inlineData: { mimeType: "image/jpeg", data: "QUJD" } }, { text: "p" }]);
assert.equal((await professor(JSON.stringify({ system: "s", prompt: "p", images: ["<script>"] }), "k")).status, 400);
assert.equal((await professor(JSON.stringify({ system: "s", prompt: "p", images: Array(5).fill("QUJD") }), "k")).status, 400);

// The standing instructions are added here, streaming or not; another short task keeps its own text.
for (const stream of [true, false]) for (const [system, text] of [["professor", professorGuidelines], ["translate", translateGuidelines], ["Reply with JSON only.", "Reply with JSON only."]]) {
  const got = [];
  globalThis.fetch = async (_url, init) => { got.push(JSON.parse(init.body).systemInstruction.parts[0].text); return new Response(JSON.stringify(ok), { status: 200 }); };
  await professor(JSON.stringify({ system, prompt: "p", stream }), "k");
  assert.ok(got.length && got.every((t) => t === text));
}

console.log("professor ok");
