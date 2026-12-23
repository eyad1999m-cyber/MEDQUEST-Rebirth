import { test } from "node:test";
import assert from "node:assert/strict";
import { curvePath, nibPath, smoothing, steady } from "../src/tutor/inkPath.ts";

const shaky = Array.from({ length: 201 }, (_, i) => [0.1 + i * 0.003, 0.5 + (i % 2 ? 0.003 : -0.003)]);
const shake = (pts) => Math.max(...pts.slice(20, -20).map((p) => Math.abs(p[1] - 0.5)));

test("each level takes out more shake, and the stroke starts and ends where the pen did", () => {
  const [, soft, silky, fluid] = smoothing.map(([, px]) => steady(shaky, px / 800, 1));
  assert.ok(shake(soft) < 0.003 && shake(silky) < shake(soft) && shake(fluid) <= shake(silky));
  assert.deepEqual(fluid[0], shaky[0]);
  assert.deepEqual(fluid.at(-1), shaky.at(-1));
});

test("a letter-sized loop keeps its size on Silky", () => {
  const loop = Array.from({ length: 121 }, (_, i) => [0.5 + 0.03 * Math.cos(i * Math.PI / 30), 0.5 + 0.03 * Math.sin(i * Math.PI / 30)]);
  const xs = steady(loop, 15 / 800, 1).slice(30, 90).map((p) => p[0]);
  assert.ok(Math.max(...xs) - Math.min(...xs) > 0.057);
});

test("dots and tiny strokes give a path without broken numbers", () => {
  assert.equal(curvePath([[5, 5], [5, 5]]), "M5 5L5 5");
  assert.equal(nibPath([[5, 5], [5, 5]], 4, "ball"), "");
  for (const nib of ["ball", "felt"]) assert.doesNotMatch(nibPath([[0, 0], [5, 0], [5, 5], [0, 5], [0, 0]], 4, nib), /NaN|Infinity/);
});
