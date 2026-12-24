import assert from "node:assert/strict";
import { sizeOfText, sizeOfMessage, depthRules } from "../src/tutor/depth.ts";
import { aboutStudent, chatPrompt, demoService, historyText, livePrompt } from "../src/tutor/service.ts";
import { professorGuidelines } from "../src/tutor/guidelines.ts";

const sentence = "It occurs in the distal 1/3 of the Fallopian tube, within the first 24 hours after ovulation.";
const paragraph = Array(5).fill(sentence).join(" "), lecture = Array(20).fill(sentence).join("\n");
for (const [t, size] of [["Oligohydramnios", "word"], ["placenta previa", "term"], [sentence, "sentence"], [paragraph, "paragraph"], [lecture, "lecture"]])
  assert.equal(sizeOfText(t), size, t.slice(0, 40));

for (const [t, size] of [
  ["Preeclampsia", "word"], ["يعني ايه preeclampsia؟", "word"], ["What is placenta previa?", "term"], ["اشرحلي placenta previa", "term"], ["ايه هو الـ cord prolapse؟", "term"],
  ["مش فاهم", "confused"], ["لسه مش فاهم النقطة دي", "confused"], ["I don't understand", "confused"], ["The patient is confused and febrile.", "question"],
  ["اشرحلي preeclampsia بالتفصيل", "lecture"], ["explain the whole lecture", "lecture"],
  ["ليه الـ blood pressure بيعلى في preeclampsia؟", "question"], ["كمل", "question"], ["thanks", "question"], ["Quiz me", "question"],
  [paragraph, "paragraph"], [lecture, "lecture"],
]) assert.equal(sizeOfMessage(t), size, t.slice(0, 40));

// One depth rule per request, matching the input, at every level.
const ctx = { fileName: "b.pdf", scope: "selection", page: 7, tool: "Explain", level: "Medical Student", quotes: [{ text: "Oligohydramnios", page: 7 }] };
const rulesIn = p => Object.keys(depthRules).filter(k => p.includes(depthRules[k]));
for (const level of ["Very Simple", "Medical Student", "Advanced/Exam Level"]) assert.deepEqual(rulesIn(livePrompt({ ...ctx, level })), ["word"]);
assert.deepEqual(rulesIn(livePrompt({ ...ctx, quotes: [{ text: sentence, page: 7 }] })), ["sentence"]);
assert.deepEqual(rulesIn(livePrompt({ ...ctx, scope: "page", quotes: [], pageText: lecture })), ["lecture"]);
assert.match(livePrompt({ ...ctx, tool: "Mnemonics" }), /chose the tool "Mnemonics"/);
assert.doesNotMatch(professorGuidelines, /500 to 900|Big Picture/);

// History: only real answers, trimmed.
const prefs = { "Explanation language": "Egyptian Arabic" };
const turns = [{ id: "s", prompt: "Why?", reply: { text: "scripted", refs: [] } }, { id: "a", prompt: "Explain", context: { ...ctx, quotes: [{ text: sentence, page: 7 }] }, reply: { text: "x".repeat(9000), refs: [], live: true } }];
assert.ok(historyText(turns, 4, 3000).includes(sentence) && !historyText(turns, 4, 3000).includes("scripted") && historyText(turns, 4, 3000).length < 4000);
assert.ok(historyText([{ id: "b", prompt: "x", reply: { text: "a".repeat(900) + " Mini Boss?", refs: [], live: true } }], 2, 600).endsWith("Mini Boss?")); // a cut answer keeps its closing question
const base = { mode: "Professor Mode", preferences: prefs };
assert.deepEqual(rulesIn(chatPrompt({ ...base, prompt: "مش فاهم", turns })), ["confused"]);
assert.deepEqual(rulesIn(chatPrompt({ ...base, prompt: "مش فاهم", turns: [] })), ["question"]);

// The settings the student changed reach the AI; the untouched examples do not.
const { defaults } = await import("../src/tutor/model.ts");
const quizzed = [{ id: "q", prompt: "x", reply: { text: "⚔️ Mini Boss: …", refs: [], live: true } }];
assert.ok(chatPrompt({ prompt: "B", turns: quizzed, mode: "Professor Mode", preferences: defaults }).includes("answering your Mini Boss") && !chatPrompt({ prompt: "B", turns: [], mode: "Professor Mode", preferences: defaults }).includes("answering your Mini Boss"));
assert.equal(aboutStudent(defaults), "");
const mine = { ...defaults, "Academic year": "Year 5", "Clinical correlation": false };
assert.match(chatPrompt({ ...base, preferences: mine, prompt: "Preeclampsia", turns: [] }), /Academic year: Year 5\.\n.*clinical correlation off/);
assert.doesNotMatch(aboutStudent(mine), /Cardiology/);

// The teaching rules asked for by the owner are in what Gemini gets.
for (const rule of ["Egyptian Arabic", "WHY and HOW", "Pathophysiology", "Clinical practice", "Earlier messages are context"]) assert.ok(professorGuidelines.includes(rule), rule);

// A typed message reaches the AI once, with its history, and no question is answered from a script.
const store = {}, sent = [];
globalThis.localStorage = { length: 0, key: () => null, getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
globalThis.fetch = async (_u, init) => { sent.push(JSON.parse(init.body)); return new Response("إجابة", { headers: { "Content-Type": "text/plain; charset=utf-8" } }); };
const seen = [], signal = new AbortController().signal;
let r = await demoService.respond({ ...base, prompt: "طب ليه؟", turns }, signal, t => seen.push(t));
assert.deepEqual([r.text, r.live, sent.length, seen.at(-1)], ["إجابة", true, 1, "إجابة"]);
assert.equal(sent[0].system, "professor"); // the server holds the instructions
assert.ok(sent[0].stream && sent[0].prompt.includes(sentence) && sent[0].prompt.includes("طب ليه؟"));
await assert.rejects(demoService.respond({ ...base, prompt: "a ".repeat(30_000), turns: [] }, signal), /too long/);
r = await demoService.respond({ ...base, prompt: "Quiz me", turns: [] }, signal, () => {});
assert.ok(r.live && sent.length === 2);
