import assert from "node:assert/strict";
import test from "node:test";
const { professor } = await import("../worker/professor.ts");

const sse = ['data: {"candidates":[{"content":{"parts":[{"text":"Hel"}]}}]}', 'data: {"candidates":[{"content":{"parts":[{"text":"lo"}]}}]}', ""].join("\n\n");
const calls = [];
test("streaming returns the answer's words as plain text and deep turns thinking on", async () => {
  globalThis.fetch = async (url, init) => { calls.push({ url: String(url), body: JSON.parse(init.body) }); return new Response(sse); };
  const r = await professor(JSON.stringify({ system: "s", prompt: "p", stream: true, deep: true }), "key");
  assert.equal(r.status, 200);
  assert.ok(r.body instanceof ReadableStream);
  assert.equal(await new Response(r.body).text(), "Hello");
  assert.match(calls[0].url, /streamGenerateContent\?alt=sse/);
  assert.equal(calls[0].body.generationConfig.thinkingConfig.thinkingBudget, -1);
});
test("without deep the thinking stays off", async () => {
  calls.length = 0;
  globalThis.fetch = async (url, init) => { calls.push(JSON.parse(init.body)); return Response.json({ candidates: [{ content: { parts: [{ text: "ok" }] } }] }); };
  const r = await professor(JSON.stringify({ system: "s", prompt: "p" }), "key");
  assert.deepEqual(r.body, { text: "ok" });
  assert.equal(calls[0].generationConfig.thinkingConfig.thinkingBudget, 0);
});

test("a stream that says nothing is dropped after a few seconds and the normal request answers", async () => {
  globalThis.fetch = async (url) => String(url).includes("streamGenerateContent")
    ? new Response(new ReadableStream({ start() { /* never sends a byte */ } }))
    : Response.json({ candidates: [{ content: { parts: [{ text: "plain" }] } }] });
  const r = await professor(JSON.stringify({ system: "s", prompt: "p", stream: true }), "key");
  assert.deepEqual(r.body, { text: "plain" });
});
