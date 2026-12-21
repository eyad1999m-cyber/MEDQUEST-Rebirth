// The inline theme script in index.html must stay allowed by the CSP hash in public/_headers.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8").replaceAll("\r\n", "\n");
const scripts = [...read("index.html").matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
assert.equal(scripts.length, 1);
const hash = createHash("sha256").update(scripts[0]).digest("base64");
assert.ok(read("public/_headers").includes(`'sha256-${hash}'`), `add 'sha256-${hash}' to script-src in public/_headers`);
console.log("csp ok");
