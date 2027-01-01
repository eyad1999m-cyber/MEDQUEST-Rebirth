import assert from "node:assert/strict";
const { strength } = await import("../src/cloud/strength.ts");
for (const [password, want] of [["", 0], ["Ab1!", 1], ["Password1!", 1], ["aaaaaaaaaaaaaaaaaa", 1], ["kidneyst", 1], ["kidneys7", 2], ["Kidneys7", 3], ["Kidneys7!", 4], ["green lamp over nile", 4]])
  assert.equal(strength(password), want, password);
console.log("strength ok");
