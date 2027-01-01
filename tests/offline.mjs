import assert from "node:assert/strict";
import test from "node:test";
import { avatarSent, forgetCard, holdAvatar, keepCard, keptCard, keptSession, unsentAvatar } from "../src/cloud/kept.ts";
import { applyReset } from "../src/cloud/progressReset.ts";

const store = (data = {}) => ({ get length() { return Object.keys(data).length; }, key: (i) => Object.keys(data)[i] ?? null,
  getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = String(v); }, removeItem: (k) => { delete data[k]; } });

test("an expired session still opens the app; no session or a damaged one does not", () => {
  const s = { user: { id: "u" }, refresh_token: "r", expires_at: 1 };
  assert.equal(keptSession(store({ "sb-x-auth-token": JSON.stringify(s) })).user.id, "u");
  assert.equal(keptSession(store()), null);
  assert.equal(keptSession(store({ "sb-x-auth-token": "{oops" })), null);
});
test("the card is kept per student, and an unsent doctor wins until it is saved", () => {
  const s = store();
  keepCard("u", { full_name: "A", avatar: { hair: 1 } }, s);
  assert.equal(keptCard("other", s), null);
  holdAvatar("u", { hair: 2 }, s);
  assert.deepEqual(keptCard("u", s).avatar, { hair: 2 });
  avatarSent("u", { hair: 1 }, s); // an older save finished: the newer one still waits
  assert.deepEqual(unsentAvatar("u", s), { hair: 2 });
  avatarSent("u", { hair: 2 }, s);
  assert.deepEqual(keptCard("u", s).avatar, { hair: 1 });
});
test("a progress reset keeps the offline switch, not the old card or doctor", async () => {
  const s = store({ "medquest.offline.v1": "1", "medquest.wallet.v1": "{}" });
  keepCard("u", { full_name: "A", avatar: {} }, s); holdAvatar("u", { hair: 2 }, s);
  assert.equal(await applyReset(s, null, false), false); // no answer, as offline: nothing is touched
  assert.ok(keptCard("u", s));
  assert.equal(await applyReset(s, "r1", false), true);
  assert.equal(s.getItem("medquest.offline.v1"), "1");
  assert.equal(keptCard("u", s), null);
  assert.equal(unsentAvatar("u", s), null);
  assert.equal(s.getItem("medquest.wallet.v1"), null);
  assert.equal(await applyReset(s, "r1", false), false); // once
  keepCard("u", { full_name: "A", avatar: {} }, s); holdAvatar("u", { hair: 3 }, s); forgetCard("u", s);
  assert.equal(keptCard("u", s) ?? unsentAvatar("u", s), null);
});
