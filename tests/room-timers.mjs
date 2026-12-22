import test from "node:test";
import assert from "node:assert/strict";
import { fraction, stageOf, prize, timers } from "../src/cloud/roomTimers.ts";

const room = (o) => ({ focus_minutes: 60, break_minutes: 1, rounds: 1, timer_start: null, timer_paused: null, timer_kind: "tree", timer_done: 0, ...o });
test("a tree grows over several sessions", () => {
  assert.equal(fraction(room({ timer_done: 120 }), 60 * 60), 180 / 300);
  assert.equal(fraction(room({ timer_done: 240 }), 3600), 1);
  assert.equal(fraction(room({ timer_kind: null }), 100), 0);
});
test("art cell: 0 to 6 while growing, 7 when finished", () => {
  assert.deepEqual([0, 0.14, 0.5, 0.99, 1].map(stageOf), [0, 0, 3, 6, 7]);
});
test("prizes", () => {
  assert.deepEqual(prize("tree"), { coins: 900, xp: 0, potion: false });
  assert.deepEqual(prize("ice"), { coins: 45, xp: 0, potion: false });
  assert.deepEqual(prize("candle"), { coins: 0, xp: 90, potion: false });
  assert.deepEqual(prize("fireplace"), { coins: 180, xp: 360, potion: false });
  assert.equal(prize("potion").potion, true);
  assert.equal(timers.hourglass.goal, 120);
});
