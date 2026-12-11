import assert from "node:assert/strict";
import { importWithRetry, retryable, retryDelays, failedModuleUrl } from "../src/lazyRetry.ts";

const waits = [];
const wait = async (ms) => { waits.push(ms); };

// Succeeds first time: no waiting.
assert.equal(await importWithRetry(async () => "ok", [10, 20], wait), "ok");
assert.deepEqual(waits, []);

// Two transient failures, then success: waits use the configured delays in order.
let calls = 0;
const flaky = async () => { if (++calls < 3) throw new Error("chunk " + calls); return "loaded"; };
assert.equal(await importWithRetry(flaky, [10, 20], wait), "loaded");
assert.equal(calls, 3);
assert.deepEqual(waits, [10, 20]);

// Persistent failure: original error after 1 + delays.length attempts.
waits.length = 0;
let attempts = 0;
await assert.rejects(
  importWithRetry(async () => { attempts++; throw new Error("offline"); }, [5, 5], wait),
  /offline/,
);
assert.equal(attempts, 3);
assert.deepEqual(waits, [5, 5]);
assert.deepEqual([...retryDelays], [400, 1200]);

// Browsers cache a failed dynamic import: later attempts use a cache-busted URL.
const chunk = "http://127.0.0.1:4793/assets/Game-qUqAcMid.js";
assert.equal(failedModuleUrl(new TypeError("Failed to fetch dynamically imported module: " + chunk)), chunk);
assert.equal(failedModuleUrl(new TypeError("error loading dynamically imported module: " + chunk + "?retry=1")), chunk);
assert.equal(failedModuleUrl(new TypeError("Importing a module script failed.")), null);
waits.length = 0;
let original = 0;
const busted = [];
const result = await importWithRetry(
  async () => { original++; throw new TypeError("Failed to fetch dynamically imported module: " + chunk); },
  [5, 5],
  wait,
  async (url) => { busted.push(url); if (busted.length < 2) throw new TypeError("Failed to fetch dynamically imported module: " + url); return { default: "Game" }; },
);
assert.deepEqual(result, { default: "Game" });
assert.equal(original, 1, "the cached original import is tried once");
assert.equal(busted.length, 2);
assert(busted.every((url) => url.startsWith(chunk + "?retry=")), busted.join());
assert.notEqual(busted[0], busted[1], "each retry uses a distinct URL");
// Without a URL in the message (e.g. Safari) retries repeat the original import.
let safari = 0;
await assert.rejects(importWithRetry(async () => { safari++; throw new TypeError("Importing a module script failed."); }, [1], wait, async () => { throw new Error("must not be called"); }), /Importing a module script failed/);
assert.equal(safari, 2);

// retryable: reset creates a new instance so a cached rejection is not reused.
let made = 0;
const holder = retryable(() => ({ id: ++made }));
const first = holder.current;
assert.equal(holder.current, first, "stable until reset");
holder.reset();
assert.notEqual(holder.current, first);
assert.equal(holder.current.id, 2);
console.log("Lazy import retry and reset passed");
