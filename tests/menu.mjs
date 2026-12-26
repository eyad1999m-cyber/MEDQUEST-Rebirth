import assert from "node:assert/strict";
import { test } from "node:test";
import { fit, put, step } from "../src/menuLayout.ts";

const base = [["Home", ["Dashboard", "Guide"]], ["Learning", ["Library", "Practice"]], ["Social", ["Friends"]]];
const l = fit(null, base), rows = (x) => x.groups.map(([g, p]) => [g, ...p].join(" ")).join(" | ");
test("a saved menu survives new, removed, repeated and damaged entries, and never hides the Guide", () => {
  assert.deepEqual(l, { groups: base, hidden: [], folded: [] });
  const old = fit({ groups: [["Social", ["Practice", "Gone", "Practice"]], ["Old", ["Friends"]], 5, ["Home", "x"]], hidden: ["Guide", "Gone", "Friends", 3], folded: ["Social", "Old"] }, base);
  assert.equal(rows(old), "Social Practice Friends | Home Dashboard Guide | Learning Library");
  assert.deepEqual([old.hidden, old.folded], [["Friends"], ["Social"]]);
  for (const bad of ["x", 4, [], { groups: {}, hidden: 1 }]) assert.deepEqual(fit(bad, base), l);
});
test("rows are dropped anywhere, also in another group", () => {
  assert.equal(rows(put(l, "Friends", "Dashboard")), "Home Dashboard Friends Guide | Learning Library Practice | Social");
  assert.equal(rows(put(l, "Friends", "Learning")), "Home Dashboard Guide | Learning Friends Library Practice | Social");
  assert.equal(rows(put(l, "Dashboard", "Guide")), "Home Guide Dashboard | Learning Library Practice | Social Friends");
  assert.equal(rows(put(l, "Friends", null)), "Home Friends Dashboard Guide | Learning Library Practice | Social");
  assert.equal(rows(put(l, "Home", "Social")), "Learning Library Practice | Social Friends | Home Dashboard Guide");
  assert.equal(rows(put(l, "Social", null)), "Social Friends | Home Dashboard Guide | Learning Library Practice");
  assert.equal(put(l, "Home", "Home"), l);
});
test("arrows move one step, cross groups, and stop at the ends", () => {
  assert.equal(rows(step(l, "Guide", -1)), "Home Guide Dashboard | Learning Library Practice | Social Friends");
  assert.equal(rows(step(l, "Library", -1)), "Home Dashboard Guide Library | Learning Practice | Social Friends");
  assert.equal(rows(step(l, "Guide", 1)), "Home Dashboard | Learning Guide Library Practice | Social Friends");
  assert.equal(rows(step(l, "Learning", -1)), "Learning Library Practice | Home Dashboard Guide | Social Friends");
  assert.equal(rows(step(l, "Learning", 1)), "Home Dashboard Guide | Social Friends | Learning Library Practice");
  for (const [n, by] of [["Dashboard", -1], ["Friends", 1], ["Home", -1], ["Social", 1]]) assert.equal(step(l, n, by), l, n);
});
