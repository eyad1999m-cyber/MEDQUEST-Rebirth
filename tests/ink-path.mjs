import { test } from "node:test";
import assert from "node:assert/strict";
import { closedArea, curvePath, inside, nibPath, pressed, shapePoints, shapes, smoothing, steady } from "../src/tutor/inkPath.ts";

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
  for (const nib of ["ball", "felt", "fountain", "calligraphy"]) assert.doesNotMatch(nibPath([[0, 0], [5, 0], [5, 5], [0, 5], [0, 0]], 4, nib), /NaN|Infinity/);
});

test("shapes stay in the box that was drawn, and the lasso only takes what is inside it", () => {
  for (const [kind] of shapes) for (const [x, y] of shapePoints(kind, [0.6, 0.7], [0.2, 0.3])) {
    if (kind !== "arrow") assert.ok(x >= 0.2 - 1e-9 && x <= 0.6 + 1e-9 && y >= 0.3 - 1e-9 && y <= 0.7 + 1e-9, kind);
  }
  const corner = [[0, 0], [1, 0], [1, 0.2], [0.2, 0.2], [0.2, 1], [0, 1]];
  assert.ok(inside([0.1, 0.9], corner) && inside([0.9, 0.1], corner));
  assert.ok(!inside([0.6, 0.6], corner) && !inside([1.1, 0.1], corner));
});

test("a tap paints a closed area only, and its outline follows the lines", () => {
  const w = 40, h = 30, wall = new Uint8Array(w * h), box = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x === x0 || x === x1 || y === y0 || y === y1) wall[y * w + x] = 1; };
  box(5, 5, 25, 20); box(12, 10, 15, 13); // a box with a letter in it
  const edge = closedArea(wall, w, h, 8, 8);
  assert.deepEqual(edge, [[6, 6], [25, 6], [25, 20], [6, 20], [6, 6]]);
  assert.equal(closedArea(wall, w, h, 30, 25), null); // outside
  assert.equal(closedArea(wall, w, h, 5, 5), null); // on the line
  wall[5 * w + 10] = 0; // a gap in the top line
  assert.equal(closedArea(wall, w, h, 8, 8), null);
  wall.fill(1);
  for (const [x, y] of [[3, 3], [4, 3], [4, 4], [5, 4], [5, 5], [4, 5], [3, 5], [3, 4 + 2]]) wall[y * w + x] = 0;
  assert.ok(closedArea(wall, w, h, 3, 3).length >= 4); // a crooked area ends its walk
});

test("a harder press makes a wider line, and pressure can be turned off", () => {
  const widths = [0.05, 0.2, 0.35, 0.6, 1].map((f) => pressed(f, 1));
  assert.deepEqual([...widths].sort((a, b) => a - b), widths);
  assert.ok(widths[0] < 0.6 && widths[4] > 1.4 && Math.abs(widths[2] - 1) < 0.1);
  assert.equal(pressed(0.9, 0), 1);
  assert.ok(pressed(0.3, 1, 1) > 2 * pressed(0.3, 1));
  const line = Array.from({ length: 40 }, (_, i) => [i * 3, 50]), tall = (press) => { const ys = nibPath(line, 10, "ball", press).match(/-?[\d.]+/g).map(Number).filter((_, i) => i % 2); return Math.max(...ys) - 50; };
  assert.ok(tall(line.map(() => 1.5)) > 1.8 * tall(line.map(() => 0.6)));
});

{ // a shaky underline comes out straight and level; a letter-sized or curved stroke is left alone
  const { ruled } = await import("../src/tutor/inkPath.ts");
  const line = ruled([[0.1, 0.5], [0.3, 0.502], [0.5, 0.501]], 800, 1000);
  assert.ok(line && line.length === 3 && line[0][1] === line[2][1]);
  assert.equal(ruled([[0.1, 0.5], [0.12, 0.5]], 800, 1000), null);
  assert.equal(ruled([[0.1, 0.5], [0.3, 0.56], [0.5, 0.5]], 800, 1000), null);
}
