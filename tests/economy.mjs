import assert from "node:assert/strict";
import { earned } from "../src/economy/wallet.ts";

// 1 coin per whole focused minute; damaged durations earn nothing.
assert.equal(earned([{ minutes: 50 }, { minutes: 25.7 }, { minutes: -3 }]), 75);
assert.equal(earned([]), 0);
console.log("Economy wallet passed");
