import assert from "node:assert/strict";
import { buildPrompt, styles } from "../src/infographics/prompts.ts";

assert.equal(new Set(styles.map(s => s.id)).size, styles.length);
for (const s of styles) {
  const p = buildPrompt("  Ectopic Pregnancy ", s);
  assert.match(p, /about "Ectopic Pregnancy" for a medical student/);
  assert.match(p, /Generate it as an image/);
}
console.log("infographics ok");
