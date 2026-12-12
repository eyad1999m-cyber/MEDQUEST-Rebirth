import assert from "node:assert/strict";
import { freeUsed, askAI, FREE_DAILY, LimitError, siteUrl } from "../src/tutor/aiAccount.ts";

const m = new Map();
const store = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
m.set("medquest.ai.free-usage.v1", JSON.stringify({ day: "2026-12-12", count: 7 }));
assert.equal(freeUsed(store, "2026-12-12"), 7);
assert.equal(freeUsed(store, "2026-12-13"), 0); // a new day starts at zero
m.set("medquest.ai.free-usage.v1", "not json");
assert.equal(freeUsed(store, "2026-12-12"), 0);

// Free quota used up: refuse before any network call.
globalThis.localStorage = store;
m.set("medquest.ai.free-usage.v1", JSON.stringify({ day: new Date().toISOString().slice(0, 10), count: FREE_DAILY }));
await assert.rejects(askAI("s", "p", new AbortController().signal), LimitError);

assert.equal(siteUrl("ChatGPT", "a b"), "https://chatgpt.com/?q=a%20b");
assert.equal(siteUrl("Claude", "x".repeat(7000)), "https://claude.ai/new"); // too long for a URL: home page, prompt copied
assert.equal(siteUrl("Gemini", "a"), "https://gemini.google.com/app");
console.log("ai-account ok");
