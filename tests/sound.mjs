import test from "node:test";
import assert from "node:assert/strict";
import { readVolumes, setVolumes } from "../src/sound.ts";
test("volumes default to full, save, and reject bad values", () => {
  const m = new Map(), s = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  assert.deepEqual(readVolumes(s), { effects: 1, music: 1 });
  setVolumes({ effects: 0.3, music: 0 }, s);
  assert.deepEqual(readVolumes(s), { effects: 0.3, music: 0 });
  m.set("medquest.sound.v1", '{"effects":7,"music":"x"}');
  assert.deepEqual(readVolumes(s), { effects: 1, music: 1 });
});
