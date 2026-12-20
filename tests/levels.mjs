import assert from "node:assert/strict";
import { levelOf, startXP, level, rankAt, MAX_LEVEL } from "../src/levels.ts";

assert.equal(level(0), 1);
assert.equal(level(199), 1);
assert.equal(level(200), 2); // ~20 questions to level 2
assert.equal(levelOf(0).left, 200);
assert.equal(startXP(3), 200 + 240);
// startXP and levelOf agree on every boundary.
for (let n = 2; n <= MAX_LEVEL; n++) { assert.equal(level(startXP(n)), n); assert.equal(level(startXP(n) - 1), n - 1); }
assert.equal(level(10 ** 9), MAX_LEVEL);
assert.equal(levelOf(10 ** 9).fraction, 1);
assert.ok(startXP(MAX_LEVEL) > 200_000 && startXP(MAX_LEVEL) < 230_000);
assert.equal(rankAt(24), "Intern");
assert.equal(rankAt(25), "Resident");
console.log("levels ok");
