import test from "node:test";
import assert from "node:assert/strict";
import { answer, begin, shardCount, shards } from "../src/revenge/revenge.ts";
import { readMisses, recordAnswer } from "../src/stats.ts";

const memory = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };

test("15 shards that tile the circle", () => {
  assert.equal(shards.length, shardCount);
  // shoelace area of every shard adds up to the polygonal circle (24-gon of radius 50)
  const area = (p) => Math.abs(p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * y; }, 0)) / 2;
  const total = shards.reduce((s, x) => s + area(x.points), 0), circle = 24 / 2 * 50 * 50 * Math.sin(2 * Math.PI / 24);
  assert.ok(Math.abs(total - circle) < 1, `${total} vs ${circle}`);
});

test("right answers place shards until restored; three misses shatter", () => {
  let r = begin();
  for (let i = 0; i < shardCount; i++) r = answer(r, true);
  assert.equal(r.result, "restored");
  r = answer(answer(answer(answer(begin(), true), false), false), false);
  assert.deepEqual([r.placed, r.hearts, r.result], [1, 0, "shattered"]);
  assert.equal(answer(r, true), r);
});

test("misses join the revenge list and a right answer clears them", () => {
  const s = memory();
  recordAnswer(s, false, "Heart Sounds:sample-0");
  recordAnswer(s, false, "Heart Sounds:sample-0");
  recordAnswer(s, false, "Heart Valves:sample-1");
  recordAnswer(s, true);
  assert.deepEqual(readMisses(s), ["Heart Sounds:sample-0", "Heart Valves:sample-1"]);
  recordAnswer(s, true, "Heart Sounds:sample-0");
  assert.deepEqual(readMisses(s), ["Heart Valves:sample-1"]);
});
