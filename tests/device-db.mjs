// iOS drops the IndexedDB connection while the app is in the background: saved things must still be read and saved after it.
import test from "node:test";
import assert from "node:assert/strict";
import { deviceDb } from "../src/deviceDb.ts";

const saved = new Map();
let opens = 0, live = null, failWith = null;
const later = (f) => queueMicrotask(f);
globalThis.indexedDB = {
  open() {
    opens++;
    const req = {}, d = {
      transaction() {
        if (failWith) throw Object.assign(new Error(), { name: failWith });
        if (d !== live) throw Object.assign(new Error("Connection to Indexed Database server lost"), { name: "UnknownError" });
        const tx = {}, done = (result) => { later(() => tx.oncomplete()); return { result }; };
        tx.objectStore = () => ({ put: (v) => done(saved.set(v.id, v) && v.id), getAll: () => done([...saved.values()]) });
        return tx;
      },
    };
    later(() => { live = d; req.result = d; req.onsuccess(); });
    return req;
  },
};
const drop = () => { live = null; };

test("a dropped connection is opened again, for reading and for saving", async () => {
  const run = deviceDb("x", () => {});
  await run("s", "readwrite", (s) => s.put({ id: 1 }));
  drop();
  assert.deepEqual(await run("s", "readonly", (s) => s.getAll()), [{ id: 1 }]);
  drop();
  await run("s", "readwrite", (s) => s.put({ id: 2 }));
  assert.equal(saved.size, 2);
  assert.equal(opens, 3);
});

test("a failure of another kind, or one that stays, is reported", async () => {
  const run = deviceDb("x", () => {});
  for (const [name, tries] of [["QuotaExceededError", 1], ["UnknownError", 2]]) {
    failWith = name;
    const before = opens;
    await assert.rejects(run("s", "readonly", (s) => s.getAll()), { name });
    assert.ok(opens - before <= tries);
  }
});
