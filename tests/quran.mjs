import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { soundOf } from "../src/quran/audio.ts";
import { forget, hasQuran, learn, names, nextReview, openToday, order, QURAN_KEY, readQuran, saveQuran, todaysQuran } from "../src/quran/plan.ts";
import { ayahs, basmala } from "../src/quran/text.ts";

// The words: every surah with its ayah count in the Medina mushaf, and a checksum of the text that was matched with a second source.
const counts = [40, 46, 42, 29, 19, 36, 25, 22, 17, 19, 26, 30, 20, 15, 21, 11, 8, 8, 19, 5, 8, 8, 11, 11, 8, 3, 9, 5, 4, 7, 3, 6, 3, 5, 4, 5, 6];
assert.deepEqual(Object.values(ayahs).map((a) => a.length), counts);
assert.deepEqual(Object.keys(ayahs), Object.keys(names));
assert.equal(createHash("sha256").update(JSON.stringify([basmala, ayahs])).digest("hex"), "2e603577e908817817f1963ee57ddc3429aa1efed2dd2b854ff7ceaa532654c2", "the Quran text changed: generate it again and match it with a second source");

assert.deepEqual([undefined, { is_admin: true, student_no: 1 }, { is_admin: false, student_no: 4 }, { is_admin: false, student_no: 5 }].map(hasQuran), [false, true, true, false], "two accounts only");
assert.equal(order.length, 36); assert.equal(new Set(order).size, 36);
assert.deepEqual(order.slice(0, 12), [103, 104, 105, 106, 107, 108, 109, 110, 111, 113, 114, 102], "from Al-Asr down, without Al-Ikhlas, then back up");

const box = new Map(), store = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v) };
let q = readQuran(store);
assert.deepEqual(todaysQuran(q, "2026-12-29"), { review: [], next: 103, rest: false });
q = learn(q, 103, "2026-12-29");
assert.deepEqual(todaysQuran(q, "2026-12-29"), { review: [], next: 104, rest: true }, "one new surah a day");
assert.deepEqual(todaysQuran(q, "2026-12-30"), { review: [103], next: 104, rest: false }, "the old one, then the new one");
q = learn(learn(q, 103, "2026-12-30"), 104, "2026-12-30");
assert.equal(q.done[103].learned, "2026-12-29", "a review keeps the day it was learned");
assert.deepEqual(todaysQuran(q, "2026-12-31").review, [104]);
q = learn(q, 104, "2026-12-31");
assert.deepEqual(todaysQuran(q, "2027-01-01").review, [104], "the last surah comes back daily until the next is learned");
assert.deepEqual(todaysQuran(q, "2027-01-06").review, [103, 104], "an older one after a week, across the year's end");
assert.equal(nextReview(q, 103), "2027-01-06"); assert.equal(nextReview(q, 104), "2027-01-01");
assert.equal(todaysQuran(forget(q, 103), "2027-01-06").next, 103);
assert.ok(saveQuran(store, q)); assert.deepEqual(readQuran(store), q);
for (const bad of ["{", "null", '{"done":{"112":{"learned":"2026-01-01","reviewed":"2026-01-01"},"103":{"learned":5},"104":null},"speed":9}']) { box.set(QURAN_KEY, bad); assert.deepEqual(readQuran(store), { done: {}, speed: 1, times: 1 }); }
let all = readQuran(store); for (const n of order) all = learn(all, n, "2026-01-01");
assert.equal(todaysQuran(all, "2026-01-02").next, undefined);

box.clear();
assert.equal(openToday(store, "2026-12-29"), true); assert.equal(openToday(store, "2026-12-29"), false, "once a day");
saveQuran(store, learn(readQuran(store), 103, "2026-12-30")); assert.equal(openToday(store, "2026-12-30"), false, "already done on another device");
assert.equal(openToday(store, "2026-12-31"), true, "the next day it opens again");

assert.match(soundOf(103, 1), /\/103001\.mp3$/); assert.match(soundOf(103, 0), /\/001001\.mp3$/);
const csp = readFileSync(new URL("../public/_headers", import.meta.url), "utf8").match(/media-src ([^;]*)/)[1];
assert.ok(csp.includes(new URL(soundOf(103, 1)).origin), "the recitation's site is allowed");
console.log("quran: passed");

// The recitation test: what the AI heard against the mushaf, in everyday spelling.
const { check, letters } = await import("../src/quran/recite.ts");
const marks = (n, heard) => check(n, heard)?.ayahs.map((a) => a.map((w) => w.mark).join(" "));
const asr = "[00:01] أعوذ بالله من الشيطان الرجيم\n[00:04] بسم الله الرحمن الرحيم\n[00:06] والعصر\n[00:08] إن الإنسان لفي خسر\n[00:11] إلا الذين آمنوا وعملوا الصالحات وتواصوا بالحق وتواصوا بالصبر";
assert.ok(marks(103, asr).every((a) => /^ok( ok)*$/.test(a)), "a right recitation, with its opening"); assert.deepEqual(check(103, asr).extra, []);
assert.deepEqual(marks(103, asr.replace("لفي ", "").replace("بالصبر", "بالصدر")), ["ok", "ok ok missed ok", "ok ok ok ok ok ok ok ok near"]);
assert.deepEqual(marks(109, "قل يا أيها الكافرون لكم دينكم ولي دين"), ["ok ok ok", "missed missed missed missed", "missed missed missed missed missed", "missed missed missed missed missed", "missed missed missed missed missed", "ok ok ok ok"]);
assert.deepEqual(marks(108, "إنا أعطيناك الكوثر فصل لربك"), ["ok ok ok", "ok ok left", "left left left left"], "stopping early is not a mistake in every word after it");
assert.equal(check(82, "إذا السماء انشقت").ayahs[0][2].mark, "wrong");
assert.deepEqual(check(114, "قل أعوذ برب الناس ملك الناس ملك الناس إله الناس").extra.length, 2, "a repeat is not a mistake");
for (const none of ["", "[?]", "الحمد لله رب العالمين الرحمن الرحيم مالك يوم الدين"]) assert.equal(check(103, none), undefined);
for (const n of Object.keys(ayahs)) assert.ok(check(+n, ayahs[n].join(" ")).ayahs.flat().every((w) => w.mark === "ok"), "the mushaf matches itself " + n);
for (const [a, b] of [["ٱلصَّلَوٰةَ", "الصلاة"], ["يَـٰٓأَيُّهَا", "أيها"], ["يَوۡمَئِذࣲ", "يومئذ"], ["إِۦلَٰفِهِمۡ", "إيلافهم"], ["ٱلۡمَوۡءُۥدَةُ", "الموءودة"]]) assert.equal(letters(a), letters(b));
console.log("quran recitation: passed");
