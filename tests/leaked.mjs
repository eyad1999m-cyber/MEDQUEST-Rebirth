import assert from "node:assert/strict";
const { leaked } = await import("../src/cloud/leaked.ts");
let asked = "";
globalThis.fetch = async (u) => { asked = String(u); return new Response("0018A45C4D1DEF81644B54AB7F969B88D65:1\r\n1E4C9B93F3F0682250B6CF8331B7EE68FD8:9\r\n"); };
assert.equal(await leaked("password"), true);
assert.ok(asked.endsWith("/range/5BAA6")); // only the prefix is sent
assert.equal(await leaked("a much better one 91"), false);
globalThis.fetch = async () => { throw new Error("offline"); };
assert.equal(await leaked("password"), false);
console.log("leaked ok");
