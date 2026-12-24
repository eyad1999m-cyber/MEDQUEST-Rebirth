import assert from "node:assert/strict";
import { test } from "node:test";
import { items, sources } from "../src/noor/content.ts";
import { NOOR_KEY, readNoor, saveNoor, take } from "../src/noor/noor.ts";

const store = (v) => { const m = new Map(v ? [[NOOR_KEY, v]] : []); return { getItem: (k) => m.get(k) ?? null, setItem: (k, x) => m.set(k, x) }; };
const bare = (s) => s.replace(/[\u064b-\u0652\u0670]/g, "").replace(/[أإآ]/g, "ا");
// Letters of each whole ayah, copied from the Quranic Universal Library (qul.tarteel.ai, Medina mushaf), not from content.ts.
const mushaf = {
  "20:114": "فتعالى الله الملك الحق ولا تعجل بالقران من قبل ان يقضى اليك وحيه وقل رب زدني علما", "94:5": "فان مع العسر يسرا",
  "3:173": "الذين قال لهم الناس ان الناس قد جمعوا لكم فاخشوهم فزادهم ايمانا وقالوا حسبنا الله ونعم الوكيل",
  "20:25": "قال رب اشرح لي صدري", "20:26": "ويسر لي امري", "65:3": "ويرزقه من حيث لا يحتسب ومن يتوكل على الله فهو حسبه ان الله بالغ امره قد جعل الله لكل شيء قدرا",
  "13:28": "الذين امنوا وتطمئن قلوبهم بذكر الله الا بذكر الله تطمئن القلوب",
  "2:286": "لا يكلف الله نفسا الا وسعها لها ما كسبت وعليها ما اكتسبت",
  "58:11": "يرفع الله الذين امنوا منكم والذين اوتوا العلم درجات والله بما تعملون خبير", "96:1": "اقرا باسم ربك الذي خلق",
  "11:115": "واصبر فان الله لا يضيع اجر المحسنين", "78:9": "وجعلنا نومكم سباتا", "2:153": "يا ايها الذين امنوا استعينوا بالصبر والصلاة ان الله مع الصابرين",
};

test("every ayah is in the mushaf at the number it names", () => {
  for (const i of items.filter((x) => x.kind === "ayah")) {
    const { no, from, to = from } = i.surah, parts = i.text.split(" ۝ ");
    assert.equal(parts.length, to - from + 1, i.id);
    parts.forEach((p, n) => assert.ok(mushaf[`${no}:${from + n}`]?.includes(bare(p)), i.id));
  }
});
test("every hadith names Bukhari or Muslim, and a general du'a names nobody", () => {
  for (const i of items) {
    if (i.kind === "ayah") assert.ok(i.surah && !i.hadith, i.id);
    else if (i.kind === "general") { assert.deepEqual(sources(i), [], i.id); assert.ok(!/ﷺ|Prophet|النبي/.test(i.meaning.join()), i.id); }
    else { assert.ok(i.hadith?.length && !i.surah, i.id); for (const h of i.hadith) { assert.ok(["bukhari", "muslim"].includes(h.book)); assert.match(h.no, /^\d+[a-z]?$/); } }
    for (const s of [i.meaning, i.why, i.message]) assert.match(s[1], /[\u0600-\u06ff]/, i.id);
    assert.ok(i.moments.length + i.moods.length, i.id);
  }
  assert.equal(new Set(items.map((i) => i.id)).size, items.length);
});
test("each mood opens with the words the owner chose, and break texts are short", () => {
  const first = (m) => items.find((i) => i.moods.includes(m)).id;
  assert.deepEqual(["lazy", "anxious", "motivation", "knowledge"].map(first), ["kasal", "hasbuna", "usr", "zidni"]);
  for (const i of items.filter((x) => x.moments.includes("break"))) assert.ok(bare(i.text).length < 75, i.id);
});
test("opening shows once a day, and nothing repeats until all were seen", () => {
  const s = store(), pool = items.filter((i) => i.moments.includes("open")).length, ids = [];
  for (let d = 0; d < pool; d++) { ids.push(take(s, "open", "day" + d).id); assert.equal(take(s, "open", "day" + d), null); }
  assert.equal(new Set(ids).size, pool);
  assert.equal(take(s, "open", "next").id, ids[0]);
});
test("how often: every time, every second time, once a day", () => {
  const run = (often) => { const s = store(); saveNoor(s, { often }); return ["a", "a", "a", "b"].map((d) => !!take(s, "before", d)); };
  assert.deepEqual(run("always"), [true, true, true, true]);
  assert.deepEqual(run("second"), [true, false, true, false]);
  assert.deepEqual(run("day"), [true, false, false, true]);
});
test("switches: one moment off, all off, and a damaged entry", () => {
  const s = store(); saveNoor(s, { break: false, often: "always" });
  assert.equal(take(s, "break", "a"), null); assert.ok(take(s, "before", "a"));
  saveNoor(s, { on: false });
  for (const m of ["open", "before", "break"]) assert.equal(take(s, m, "z"), null);
  assert.equal(readNoor(store("{oops")).on, true);
  assert.equal(take({ getItem: () => null, setItem: () => { throw new Error("full"); } }, "before", "a").kind, "ayah");
});
