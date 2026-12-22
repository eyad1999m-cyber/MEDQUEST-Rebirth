import assert from "node:assert/strict";
import test from "node:test";
const { professor } = await import("../worker/professor.ts");

const sse = ['data: {"candidates":[{"content":{"parts":[{"text":"Hel"}]}}]}', 'data: {"candidates":[{"content":{"parts":[{"text":"lo"}]},"finishReason":"STOP"}]}', ""].join("\n\n");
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
test("the light model is never sent thinkingConfig, which it refuses", async () => {
  calls.length = 0;
  globalThis.fetch = async (url, init) => { calls.push(JSON.parse(init.body)); return Response.json({ candidates: [{ content: { parts: [{ text: "ok" }] } }] }); };
  const r = await professor(JSON.stringify({ system: "s", prompt: "p" }), "key");
  assert.deepEqual(r.body, { text: "ok" });
  assert.equal(calls[0].generationConfig.thinkingConfig, undefined);
});

test("a stream that says nothing is dropped after a few seconds and the normal request answers", async () => {
  globalThis.fetch = async (url) => String(url).includes("streamGenerateContent")
    ? new Response(new ReadableStream({ start() { /* never sends a byte */ } }))
    : Response.json({ candidates: [{ content: { parts: [{ text: "plain" }] } }] });
  const r = await professor(JSON.stringify({ system: "s", prompt: "p", stream: true }), "key");
  assert.deepEqual(r.body, { text: "plain" });
});

// Like the real light model: a request with thinkingConfig is a 400.
const light = (busy = 0) => async (url, init) => {
  calls.push(String(url));
  if (JSON.parse(init.body).generationConfig.thinkingConfig) return new Response("{}", { status: 400 });
  if (busy-- > 0) return new Response("{}", { status: 503 });
  return String(url).includes("streamGenerateContent") ? new Response(sse) : Response.json({ candidates: [{ content: { parts: [{ text: "ok" }] } }] });
};
test("Fast really streams from the light model, in one request", async () => {
  calls.length = 0; globalThis.fetch = light();
  const r = await professor(JSON.stringify({ system: "s", prompt: "p", stream: true }), "key");
  assert.equal(await new Response(r.body).text(), "Hello");
  assert.equal(calls.length, 1);
});
test("a busy moment is retried and never shown as a bad key", async () => {
  // Every model here refuses thinkingConfig; the light one is busy twice, so the main one answers after its own 400.
  calls.length = 0; globalThis.fetch = light(2);
  const r = await professor(JSON.stringify({ system: "s", prompt: "p" }), "key");
  assert.deepEqual(r.body, { text: "ok" });
  assert.equal(calls.length, 4);
});
test("the last words survive a missing final newline, and a cut answer says so", async () => {
  const run = async (body) => { globalThis.fetch = async () => new Response(body); return new Response((await professor(JSON.stringify({ system: "s", prompt: "p", stream: true }), "key")).body).text(); };
  assert.equal(await run(sse.trimEnd()), "Hello");
  assert.match(await run(sse.split("\n\n")[0] + "\n\n"), /^Hel\n\n.*اتقطع/s);
});
