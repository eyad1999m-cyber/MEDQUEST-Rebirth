import assert from "node:assert/strict";
import { hasCampusGift } from "../src/gift.ts";

const m = new Map(), s = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) };
assert.equal(hasCampusGift(s), false);
s.setItem("medquest.missions.v1", JSON.stringify(["daily:2026-12-20:bonus", "weekly:2026-12-19:m1"]));
assert.equal(hasCampusGift(s), false); // a daily bonus or one weekly mission is not the week
s.setItem("medquest.missions.v1", JSON.stringify(["weekly:2026-12-19:bonus"]));
assert.equal(hasCampusGift(s), true);
s.setItem("medquest.missions.v1", "[]"); // claims are pruned later; the gift stays
assert.equal(hasCampusGift(s), true);
console.log("gift ok");
