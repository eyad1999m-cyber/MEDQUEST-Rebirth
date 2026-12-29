import assert from "node:assert/strict";
const { parseReviewDays, buildPlan, replan, studyDays, covered, readPlans, writePlans, addDays, learnedPace } = await import("../src/planner/plan.ts");

const sum = (ts, f = () => true) => ts.filter(f).reduce((a, t) => a + t.minutes, 0);
// 2027-01-04 is a Monday; exam on Monday 2027-02-01 → 28 days, Fridays off → 24 study days.
const base = { start: "2027-01-04", examDate: "2027-02-01", dailyMinutes: 180, offDays: [5], revisionShare: 0.15 };
const days = studyDays(base.start, base.examDate, base.offDays);
assert.equal(days.length, 24);
assert.ok(!days.includes("2027-01-08") && !days.includes("2027-02-01"));

const topics = [{ id: "a", title: "A", minutes: 300 }, { id: "b", title: "B", minutes: 200 }, { id: "c", title: "C", minutes: 400 }];
assert.deepEqual(parseReviewDays("7, 1,3 , 3, 0, 99, x"), [1, 3, 7]);
assert.deepEqual(parseReviewDays(""), []);
const plan = buildPlan({ ...base, topics, reviewAfter: [1, 3, 7] });
assert.equal(plan.short, 0);
for (const t of topics) assert.equal(sum(plan.tasks, k => k.kind === "study" && k.topicId === t.id), t.minutes, "every topic fully planned");
for (const d of days) assert.ok(sum(plan.tasks, k => k.day === d) <= 180, "never over the daily time");
assert.ok(plan.tasks.every(k => days.includes(k.day)), "no tasks on days off or the exam day");
// Last 15% of days (4 of 24) are revision only, covering every topic.
const revise = days.slice(-4);
assert.ok(plan.tasks.filter(k => revise.includes(k.day)).every(k => k.kind === "revision"));
assert.deepEqual([...new Set(plan.tasks.filter(k => k.kind === "revision").map(k => k.topicId))].sort(), ["a", "b", "c"]);
// Topic A (300 min) ends on day 2; reviews follow 1, 3 and 7 days later (or the next study day).
const aEnd = plan.tasks.filter(k => k.topicId === "a" && k.kind === "study").at(-1).day;
const reviewsA = plan.tasks.filter(k => k.topicId === "a" && k.kind === "review");
assert.equal(reviewsA.length, 3);
assert.ok(reviewsA[0].day >= addDays(aEnd, 1) && reviewsA[2].day >= addDays(aEnd, 7));
// Default: one review 3 days after; an empty list plans none.
const def = buildPlan({ ...base, topics });
const defA = def.tasks.filter(k => k.topicId === "a" && k.kind === "review");
assert.equal(defA.length, 1);
assert.ok(defA[0].day >= addDays(def.tasks.filter(k => k.topicId === "a" && k.kind === "study").at(-1).day, 3));
assert.equal(buildPlan({ ...base, topics, reviewAfter: [] }).tasks.filter(k => k.kind === "review").length, 0);
// The 7th learning day is a buffer: no new study.
assert.ok(!plan.tasks.some(k => k.day === days[6] && k.kind === "study"));

// Too much content: reports how much does not fit and the time per day that would.
const big = buildPlan({ ...base, topics: [{ id: "x", title: "X", minutes: 10000 }] });
assert.ok(big.short > 0 && big.need > 180);
assert.ok(sum(big.tasks, k => k.kind === "study") + big.short === 10000);

// Replan: finished work stays, the rest is spread from the new day.
const full = { id: "p", exam: "Final", mode: "auto", ...base, topics, tasks: plan.tasks };
full.tasks = full.tasks.map(k => k.topicId === "a" && k.kind === "study" ? { ...k, done: true } : k);
const re = replan(full, "2027-01-11");
assert.equal(sum(re.tasks, k => k.kind === "study" && k.topicId === "a"), 300);
assert.equal(sum(re.tasks, k => k.kind === "study" && !k.done && k.topicId === "a"), 0, "a finished topic is not studied again");
assert.equal(sum(re.tasks, k => k.kind === "study" && k.topicId === "b"), 200);
assert.ok(re.tasks.filter(k => !k.done).every(k => k.day >= "2027-01-11"));
assert.equal(Math.round(covered(full) * 100), 33);

// Exam tomorrow: one day, no revision split, still plans.
assert.equal(buildPlan({ ...base, examDate: "2027-01-05", topics }).tasks.length > 0, true);
// Exam in the past: nothing to plan, everything short.
assert.equal(buildPlan({ ...base, examDate: "2027-01-01", topics }).short, 900);

// Storage keeps valid plans and skips damaged ones.
const m = new Map(), store = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
assert.deepEqual(readPlans(store), []);
writePlans([full, { id: 1 }], store);
assert.deepEqual(readPlans(store).map(p => p.id), ["p"]);
m.set("medquest.planner.v1", "{bad");
assert.deepEqual(readPlans(store), []);
const { tickFromSessions } = await import("../src/planner/plan.ts");
{
  const p = { ...full, tasks: [{ id: "1", topicId: "b", day: "2027-01-05", kind: "study", minutes: 60 }, { id: "2", topicId: "b", day: "2027-01-05", kind: "review", minutes: 10 }] };
  const at = new Date(2027, 0, 5, 14).getTime();
  const ticked = tickFromSessions(p, [{ topic: " b ", completedAt: at }, { topic: "Other", completedAt: at }]);
  assert.deepEqual(ticked.tasks.map(t => !!t.done), [true, false]);
  assert.equal(tickFromSessions(p, [{ topic: "B", completedAt: at + 864e5 }]), p, "another day ticks nothing");
}
{
  const { focused } = await import("../src/planner/plan.ts");
  const at = (d, h = 10) => new Date(2027, 0, d, h).getTime();
  const f = focused(full, [{ topic: "A", minutes: 50, completedAt: at(5) }, { topic: " a ", minutes: 25, completedAt: at(5, 20) },
    { topic: "B", minutes: 30, completedAt: at(6) }, { topic: "Other", minutes: 90, completedAt: at(6) }, { topic: "A", minutes: 40, completedAt: at(2) }]);
  assert.deepEqual(f.byDay, { "2027-01-05": 75, "2027-01-06": 30 });
  assert.deepEqual(f.byTopic, { a: 75, b: 30 });
}
{
  const { backlog, spreadBacklog, applyMoves } = await import("../src/planner/plan.ts");
  // Mon 4 .. exam Mon 11, Fridays off, 120 min a day. Today is Wed 6: 90 min missed on Tue 5, Thu 7 already has 100 min.
  const p = { id: "p", exam: "X", start: "2027-01-04", examDate: "2027-01-11", dailyMinutes: 120, offDays: [5], revisionShare: 0, mode: "auto", topics: [{ id: "a", title: "A", minutes: 300 }],
    tasks: [{ id: "m", topicId: "a", day: "2027-01-05", kind: "study", minutes: 90 }, { id: "d", topicId: "a", day: "2027-01-05", kind: "study", minutes: 30, done: true },
      { id: "w", topicId: "a", day: "2027-01-06", kind: "study", minutes: 60 }, { id: "t", topicId: "a", day: "2027-01-07", kind: "study", minutes: 100 }] };
  assert.deepEqual(backlog(p, "2027-01-06").map(t => t.id), ["m"]);
  const s = spreadBacklog(p, "2027-01-06");
  assert.deepEqual(s.moves.map(m => [m.day, m.minutes]), [["2027-01-06", 60], ["2027-01-07", 20], ["2027-01-09", 10]], "fills free time in order, last part may be small");
  assert.equal(s.left, 0);
  const after = applyMoves(p, s.moves);
  assert.equal(backlog(after, "2027-01-06").length, 0);
  for (const d of ["2027-01-06", "2027-01-07", "2027-01-09"]) assert.ok(sum(after.tasks, k => k.day === d) <= 120, "never past the daily time");
  assert.equal(sum(after.tasks, k => !k.done), 90 + 60 + 100, "no minutes lost");
  assert.equal(after.tasks.filter(k => k.day === "2027-01-06").length, 1, "joins the same topic's task on that day");
  // Manual split: 30 of 90 minutes to Sat 9, the rest stays in the backlog.
  const half = applyMoves(p, [{ taskId: "m", day: "2027-01-09", minutes: 30 }]);
  assert.deepEqual(backlog(half, "2027-01-06").map(t => t.minutes), [60]);
  assert.equal(sum(half.tasks, k => k.day === "2027-01-09"), 30);
  // Full days: nothing fits, all left.
  const full = spreadBacklog({ ...p, tasks: [p.tasks[0], { id: "z", topicId: "a", day: "2027-01-10", kind: "study", minutes: 120 }] }, "2027-01-10");
  assert.deepEqual(full.moves, []);
  assert.equal(full.left, 90);
}
{
  const { parsePages, topicsFromAi } = await import("../src/planner/scanTopics.ts");
  assert.deepEqual(parsePages("1-3, 9, 99", 10), [1, 2, 3, 9]);
  assert.deepEqual(parsePages("2-20", 50), [2, 3, 4, 5], "at most 4 pages");
  assert.deepEqual(parsePages("x", 5), []);
  const reply = '```json\n{"topics":[{"title":"Cardiology","page":3},{"title":" Nephrology ","page":20},{"title":"Endocrine","page":41},{"title":"","page":5}]}\n```';
  assert.deepEqual(topicsFromAi(reply, 60).map(t => [t.title, t.from, t.to]), [["Cardiology", 3, 19], ["Nephrology", 20, 40], ["Endocrine", 41, 60]]);
  assert.deepEqual(topicsFromAi('{"topics":[{"title":"A","page":null},{"title":"B"}]}', 60), [{ title: "A" }, { title: "B" }], "titles only when pages are unknown");
  assert.deepEqual(topicsFromAi('{"topics":[{"title":"A","page":999}]}', 60), [{ title: "A" }], "a page past the end is dropped");
  assert.deepEqual(topicsFromAi("Sorry, I can't read it.", 60), []);
}
{
  // 6 hours of content over 12 learning days with a 3 h ceiling: about 30 min a day, not 2 full days then nothing.
  const even = buildPlan({ start: "2027-01-04", examDate: "2027-01-20", dailyMinutes: 180, offDays: [5], revisionShare: 0, reviewAfter: [], topics: [{ id: "a", title: "A", minutes: 360 }] });
  const per = {};
  for (const t of even.tasks) per[t.day] = (per[t.day] ?? 0) + t.minutes;
  const loads = Object.values(per);
  assert.equal(sum(even.tasks), 360);
  assert.ok(Math.max(...loads) - Math.min(...loads) <= 1, "even share per day: " + loads);
  assert.ok(loads.length >= 12, "uses all the learning days");
  // More hours a day does not front-load: the same content still spreads the same way.
  const more = buildPlan({ start: "2027-01-04", examDate: "2027-01-20", dailyMinutes: 480, offDays: [5], revisionShare: 0, reviewAfter: [], topics: [{ id: "a", title: "A", minutes: 360 }] });
  assert.equal(Math.max(...Object.values(more.tasks.reduce((m, t) => ({ ...m, [t.day]: (m[t.day] ?? 0) + t.minutes }), {}))), Math.max(...loads));
  // Content that needs the full ceiling still gets it, and says what does not fit.
  const tight = buildPlan({ start: "2027-01-04", examDate: "2027-01-08", dailyMinutes: 60, offDays: [], revisionShare: 0, reviewAfter: [], topics: [{ id: "a", title: "A", minutes: 400 }] });
  assert.deepEqual(tight.tasks.map(t => t.minutes), [60, 60, 60, 60]);
  assert.equal(tight.short, 160);
}
{
  const { placeTopic, unplaced } = await import("../src/planner/plan.ts");
  const own = { id: "p", exam: "X", start: "2027-01-04", examDate: "2027-01-20", dailyMinutes: 120, offDays: [], revisionShare: 0, mode: "manual",
    topics: [{ id: "a", title: "A", minutes: 200 }], tasks: [{ id: "x", topicId: "a", day: "2027-01-05", kind: "study", minutes: 30 }] };
  assert.equal(unplaced(own, "a"), 170);
  const one = placeTopic(own, "a", "2027-01-06");
  assert.deepEqual(one.tasks.map(t => [t.day, t.minutes]), [["2027-01-05", 30], ["2027-01-06", 120]], "an empty day takes up to the daily time");
  const two = placeTopic(one, "a", "2027-01-06");
  assert.equal(unplaced(two, "a"), 35, "a full day still takes 15 minutes, the rest waits");
  const three = placeTopic(two, "a", "2027-01-07");
  assert.deepEqual(three.tasks.at(-1), { ...three.tasks.at(-1), day: "2027-01-07", minutes: 35 });
  assert.equal(unplaced(three, "a"), 0);
  assert.equal(placeTopic(three, "a", "2027-01-09"), three, "nothing left to place");
  const busy = placeTopic({ ...own, tasks: [{ id: "y", topicId: "a", day: "2027-01-08", kind: "study", minutes: 115 }] }, "a", "2027-01-08");
  assert.equal(busy.tasks.at(-1).minutes, 15, "a nearly full day still takes at least 15 minutes");
}
{
  // Replan keeps what the student placed by hand and plans the rest around it.
  const { buildPlan, replan } = await import("../src/planner/plan.ts");
  const b = { start: "2027-01-04", examDate: "2027-01-20", dailyMinutes: 180, offDays: [], revisionShare: 0, reviewAfter: [], topics: [{ id: "a", title: "A", minutes: 400 }, { id: "b", title: "B", minutes: 200 }] };
  const plan = { id: "p", exam: "X", mode: "auto", ...b, tasks: buildPlan(b).tasks };
  const mine = { id: "mine", topicId: "b", day: "2027-01-10", kind: "study", minutes: 150, pinned: true };
  const edited = { ...plan, tasks: [...plan.tasks.filter(t => t.topicId !== "b"), mine] };
  const again = replan(edited, "2027-01-04").tasks;
  assert.ok(again.some(t => t.id === "mine" && t.day === "2027-01-10" && t.minutes === 150), "the hand-placed task stays");
  assert.equal(sum(again, t => t.topicId === "b" && t.kind === "study"), 200, "only what is left of B is planned around it");
  assert.equal(sum(again, t => t.topicId === "a" && t.kind === "study"), 400);
  const load = {};
  for (const t of again) load[t.day] = (load[t.day] ?? 0) + t.minutes;
  assert.ok(Math.max(...Object.values(load)) <= 180, "still never past the daily time");
}
console.log("planner ok");

// pace scales study time; learnedPace reads real focus time
{
  const base = { start: "2030-01-01", examDate: "2030-01-20", dailyMinutes: 600, offDays: [], revisionShare: 0, topics: [{ id: "a", title: "A", minutes: 100 }] };
  const sum = p => buildPlan(p).tasks.filter(t => t.kind === "study").reduce((a, t) => a + t.minutes, 0);
  assert.equal(sum({ ...base, pace: 1 }), 100);
  assert.equal(sum({ ...base, pace: 1.5 }), 150);
  const topic = { id: "a", title: "A", minutes: 60, fileId: "f", from: 1, to: 20 }; // 3 min a page
  const plan = { ...base, id: "x", exam: "E", mode: "auto", topics: [topic], tasks: [] };
  const secs = s => Object.fromEntries(Array.from({ length: 12 }, (_, i) => [i + 1, s]));
  assert.equal(learnedPace(plan, { f: secs(270) }), 1.5); // 4.5 min a page against 3
  assert.equal(learnedPace(plan, { f: secs(90) }), 0.5);
  assert.equal(learnedPace(plan, { f: { 1: 400, 2: 400 } }), null);
}

// pasted topic lists are matched to the student's own book, whatever page numbers the list says
{
  const { parseTopicList, matchTopics } = await import("../src/planner/scanTopics.ts");
  assert.deepEqual(parseTopicList("1. Ectopic pregnancy ........ 9\n- Preeclampsia p. 21\nPlacenta previa"),
    [{ title: "Ectopic pregnancy", hint: 9 }, { title: "Preeclampsia", hint: 21 }, { title: "Placenta previa" }]);
  const body = t => `${t}\n` + "Lorem ipsum dolor sit amet. ".repeat(40);
  const pages = ["Contents\nEctopic pregnancy\nPreeclampsia\nPlacenta previa\nGestational diabetes", body("Foreword"), body("Ectopic Pregnancy"), body("More on the tubes"), body("Preeclampsia and eclampsia"), body("Placenta Previa")];
  const r = matchTopics(parseTopicList("Ectopic pregnancy ... 9\nPreeclampsia ... 21\nPlacenta previa ... 30\nGestational diabetes"), pages);
  assert.deepEqual(r.map(t => [t.from, t.to]), [[3, 4], [5, 5], [6, 6], [undefined, undefined]]); // contents page skipped; shifted numbers still match; last one runs to the end
}

// a topic followed by "From p47 to p53" and "PDF (53-59)" uses the PDF pages as given
{
  const { parseTopicList, matchTopics } = await import("../src/planner/scanTopics.ts");
  const l = parseTopicList("L31. GDM, cardiac disease, Vomiting, UTI in pregnancy\nFrom p47 to p53\nPDF (53-59)\nL32. Something else\nFrom p54 to p60\nPDF 60-66");
  assert.deepEqual(l, [{ title: "L31. GDM, cardiac disease, Vomiting, UTI in pregnancy", hint: 47, ranges: [[53, 59]] }, { title: "L32. Something else", hint: 54, ranges: [[60, 66]] }]);
  const r = matchTopics(l, Array.from({ length: 70 }, () => "text"));
  assert.deepEqual(r.map(t => [t.from, t.to]), [[53, 59], [60, 66]]);
}

// the page lines may also come as blocks after all topics, in the same order
{
  const { parseTopicList } = await import("../src/planner/scanTopics.ts");
  const l = parseTopicList("L31. GDM\nL32. Pre\nL33. Third\nFrom p78 to p81\nFrom p124 to p125\nFrom p127 to p129\nPDF(84-87)\nPDF(130-131)\nPDF(133-135)");
  assert.deepEqual(l.map(t => [t.hint, t.ranges]), [[78, [[84, 87]]], [124, [[130, 131]]], [127, [[133, 135]]]]);
}

// page lines alone make topics; a short or partial name finds its page
{
  const { parseTopicList, matchTopics } = await import("../src/planner/scanTopics.ts");
  const only = parseTopicList("PDF(84-87)\nPDF(130-131)");
  assert.deepEqual(only.map(t => t.ranges), [[[84, 87]], [[130, 131]]]);
  assert.deepEqual(matchTopics(only, Array.from({ length: 140 }, () => "x")).map(t => [t.title, t.from, t.to]), [["Pages 84–87", 84, 87], ["Pages 130–131", 130, 131]]);
  const body = t => `${t}\n` + "Lorem ipsum dolor sit amet. ".repeat(40);
  const pages = [body("Foreword"), body("Gestational diabetes mellitus"), body("Urinary tract infection UTI in pregnancy"), body("Other")];
  const r = matchTopics(parseTopicList("L31. GDM, gestational diabetes, cardiac disease, UTI"), pages);
  assert.equal(r[0].from, 2);
}

// a lecture number in front of the name ("L32. Preeclampsia") is not searched for
{
  const { parseTopicList, matchTopics } = await import("../src/planner/scanTopics.ts");
  const body = t => `${t}\n` + "Lorem ipsum dolor sit amet. ".repeat(40);
  assert.equal(matchTopics(parseTopicList("L32. Preeclampsia"), [body("Foreword"), body("Preeclampsia")])[0].from, 2);
}

// lectures pasted on one line are split at each "Lnn."
{
  const { parseTopicList } = await import("../src/planner/scanTopics.ts");
  const l = parseTopicList("L34. Assessment of fetal well-being, asphyxia L35. Prophylaxis, labor L36. Third one\nFrom p78 to p81\nFrom p124 to p125\nFrom p127 to p129\nPDF(84-87)\nPDF(130-131)\nPDF(133-135)");
  assert.deepEqual(l.map(t => [t.title.slice(0, 3), t.ranges]), [["L34", [[84, 87]]], ["L35", [[130, 131]]], ["L36", [[133, 135]]]]);
}

// more PDF lines than titles: the extra pages become page-only topics
{
  const { parseTopicList } = await import("../src/planner/scanTopics.ts");
  const l = parseTopicList("L34. Only one title\nPDF(84-87)\nPDF(130-131)");
  assert.deepEqual(l.map(t => [t.title, t.ranges]), [["L34. Only one title", [[84, 87], [130, 131]]]]);
}

// dash-bulleted lines, one-page PDF lines and "From p99 to" with no end
{
  const { parseTopicList } = await import("../src/planner/scanTopics.ts");
  const l = parseTopicList("L31. GDM, cardiac disease\nL32. Second\nL33. Third\n-From p99 to\n-From p118 to\n-P126\n-PDF(105-106)\n-PDF(124-127)\n-PDF(132)");
  assert.deepEqual(l.map(t => [t.title.slice(0, 3), t.ranges]), [["L31", [[105, 106]]], ["L32", [[124, 127]]], ["L33", [[132, 132]]]]);
}

// the owner's real list: each lecture has several book ranges and several PDF ranges; the next title may follow a PDF line on the same line
{
  const { parseTopicList, matchTopics, pageCount, pagesLabel } = await import("../src/planner/scanTopics.ts");
  const l = parseTopicList(`L31. GDM, cardiac disease, Vomiting, UTI in pregnancy
From p47 to p53
PDF (53-59)
L32. RH incompatibility, Anemia , DVT, Thyroid & CNS
disorders
From p50 to p51
From p54 to p59
PDF(56-57)
PDF(60-65) L33.Preterm & posterm labor, Macrosomia, Shoulder
distocia
-From p99 to p100
-From p118 to
-P126
-PDF(105-106)
-PDF(124-127)
-PDF(132)
L34. Assessment of fetal well-being
From p78 to p81
From p124 to p125
From p127 to p129
PDF(84-87)
PDF(130-131)
PDF(133-135)`);
  const t = l.filter(x => x.ranges);
  assert.deepEqual(t.map(x => x.ranges), [[[53, 59]], [[56, 57], [60, 65]], [[105, 106], [124, 127], [132, 132]], [[84, 87], [130, 131], [133, 135]]]);
  assert.equal(t.map(x => x.title.slice(0, 3)).join(), "L31,L32,L33,L34");
  const r = matchTopics(l, Array.from({ length: 140 }, () => "x")).filter(x => x.ranges);
  assert.equal(r.length, 4);
  assert.equal(pageCount(r[3]), 4 + 2 + 3);
  assert.equal(pagesLabel(r[2].ranges), "105–106, 124–127, 132");
}

// the owner's L35 sample: spaces after "p", a title that ends the previous PDF line
{
  const { parseTopicList } = await import("../src/planner/scanTopics.ts");
  const l = parseTopicList("L35. PROM, Amniotic fluid disorders, Fetal birth injuries\n From p 117 to p 118\nFrom p 121 to p123\nFrom p130 to p 131\nPDF(123-124)\nPDF(127-129)\nPDF(136-137)");
  assert.deepEqual(l.map(t => [t.title.slice(0, 3), t.hint, t.ranges]), [["L35", 117, [[123, 124], [127, 129], [136, 137]]]]);
}

// text pasted from a chat: direction marks, Arabic digits, other dashes
{
  const { parseTopicList } = await import("../src/planner/scanTopics.ts");
  const l = parseTopicList("\u200fL34. Title one\n\u200fPDF\uff08\u0668\u0664\u2014\u0668\u0667\uff09\nPDF(130\u2212131)");
  assert.deepEqual(l.map(t => t.ranges), [[[84, 87], [130, 131]]]);
}

// the speed test: minutes a page from the reader's page times
{
  const { measuredPace } = await import("../src/planner/plan.ts");
  assert.deepEqual(measuredPace({ 1: 240, 2: 300, 3: 270, 4: 5 }, 3), { pages: 3, minutes: 4.5, pace: 1.5 }); // 4 min, 4.5 min, 5 min: median 4.5; the 5 s skim is ignored
  assert.equal(measuredPace({ 1: 240, 2: 300 }, 3), null);
}

// page weights: dense pages weigh more than light ones, scanned books weigh 1
{
  const { pageWeights, topicWeight } = await import("../src/planner/scanTopics.ts");
  const dense = Array(100).fill("word").join(" "), light = Array(50).fill("word").join(" ");
  const pages = [dense, dense, dense, dense, dense, dense, light, light, dense, dense];
  const w = pageWeights(pages);
  assert.deepEqual([w[0], w[6]], [1, 0.6]);
  assert.ok(topicWeight({ from: 7, to: 8 }, w) < topicWeight({ from: 1, to: 2 }, w));
  assert.deepEqual(pageWeights(["", "", ""]), [1, 1, 1]);
}

{
  const { topicReading } = await import("../src/planner/plan.ts");
  assert.deepEqual(topicReading({ ranges: [[1, 2], [5, 6]] }, { 1: 120, 2: 5, 3: 600, 5: 240 }), { pages: 2, minutes: 6, perPage: 3 }); // page 2 under 30 s and page 3 outside the ranges are left out
  assert.equal(topicReading({ from: 1, to: 3 }, {}), null);
}

// Suggested reviews: the student's rating first, then lectures not opened for long; quiet once a review is planned or just done.
{
  const { reviewIdeas, addReviews } = await import("../src/planner/plan.ts"), day = d => new Date(2027, 0, d, 12).getTime();
  const plan = { id: "p", exam: "E", examDate: "2027-02-10", start: "2027-01-01", dailyMinutes: 60, offDays: [], revisionShare: 0, mode: "auto", tasks: [],
    topics: ["got", "stale", "half", "hard", "new"].map(id => ({ id, title: id, minutes: 100 })) };
  const known = { got: { rate: "got", last: day(19) }, stale: { last: day(2) }, half: { rate: "half", last: day(20) }, hard: { rate: "hard", last: day(20) } }, now = "2027-01-20";
  const ideas = reviewIdeas(plan, now, known);
  assert.deepEqual(ideas.map(i => [i.topicId, i.why, i.days]), [["hard", "hard", 0], ["half", "half", 0], ["stale", "stale", 18]]);
  const next = addReviews({ ...plan, tasks: [{ id: "x", topicId: "got", day: now, kind: "study", minutes: 45 }] }, ideas, now), added = next.tasks.filter(t => t.kind === "review");
  assert.deepEqual(added.map(t => [t.topicId, t.day, t.minutes, t.pinned]).sort(), [["half", now, 10, true], ["hard", "2027-01-21", 20, true], ["stale", "2027-01-21", 10, true]]);
  assert.deepEqual(reviewIdeas(next, now, known), []);
  const ticked = { ...next, tasks: next.tasks.map(t => ({ ...t, done: true })) };
  assert.deepEqual(reviewIdeas(ticked, "2027-01-22", known), []);
  assert.deepEqual(reviewIdeas(ticked, "2027-01-23", known).map(i => i.topicId), ["hard"]); // hard comes back after 2 days, half after 5
  assert.deepEqual(reviewIdeas(plan, plan.examDate, known), []);
}

{
  const { moveTask, taskPages } = await import("../src/planner/plan.ts");
  const mk = (id, day, kind, minutes) => ({ id, topicId: "T", day, kind, minutes });
  const plan = { id: "P", exam: "E", examDate: "2027-01-20", start: "2027-01-01", dailyMinutes: 120, offDays: [], revisionShare: 0, mode: "auto", topics: [{ id: "T", title: "L35", from: 117, to: 137, ranges: [[117, 118], [121, 122], [123, 124], [127, 128], [130, 131], [136, 137]], minutes: 60 }],
    tasks: [mk("a", "2027-01-02", "study", 30), mk("b", "2027-01-03", "study", 30), mk("r", "2027-01-06", "review", 6)] };
  const pg = (t) => taskPages(plan, t).map(([x, y]) => x + "-" + y).join(",");
  assert.equal(pg(plan.tasks[0]), "117-118,121-124"); // 6 of 12 pages on the first day
  assert.equal(pg(plan.tasks[1]), "127-128,130-131,136-137");
  assert.equal(pg(plan.tasks[2]), "");
  const moved = moveTask(plan, "b", "2027-01-10"), rv = moved.tasks.find((t) => t.id === "r");
  assert.equal(rv.day, "2027-01-13"); // the review keeps its 3 days after the last study task
  const early = moveTask(plan, "a", "2027-01-02"); // not the last study task and still before it: the review stays
  assert.equal(early.tasks.find((t) => t.id === "r").day, "2027-01-06");
  const past = moveTask(plan, "a", "2027-01-08"); // the first part now ends the lecture: the review follows (last study day 01-03 -> 01-08)
  assert.equal(past.tasks.find((t) => t.id === "r").day, "2027-01-11");
  const today = moveTask(plan, "b", "2027-01-02"); // moved earlier: the review comes earlier too, never on the study day itself
  assert.equal(today.tasks.find((t) => t.id === "r").day, "2027-01-05");
}

{
  const { applyMoves } = await import("../src/planner/plan.ts");
  const mk = (id, day, kind, minutes) => ({ id, topicId: "T", day, kind, minutes });
  const plan = { id: "P", exam: "E", examDate: "2027-01-20", start: "2027-01-01", dailyMinutes: 120, offDays: [], revisionShare: 0, mode: "auto", topics: [{ id: "T", title: "L", minutes: 30 }], tasks: [mk("a", "2027-01-02", "study", 30), mk("r", "2027-01-05", "review", 6)] };
  const out = applyMoves(plan, [{ taskId: "a", day: "2027-01-08", minutes: 30 }]);
  assert.equal(out.tasks.find((t) => t.kind === "review").day, "2027-01-11"); // review follows the missed lecture
}

{
  const { autoSpreadPlans } = await import("../src/planner/plan.ts");
  const mk = (id, day, kind, minutes) => ({ id, topicId: "T", day, kind, minutes });
  const base = { id: "P", exam: "E", examDate: "2027-01-20", start: "2027-01-01", dailyMinutes: 120, offDays: [], revisionShare: 0, mode: "auto", topics: [{ id: "T", title: "L", minutes: 30 }], tasks: [mk("a", "2027-01-02", "study", 30), mk("r", "2027-01-05", "review", 6)] };
  assert.equal(autoSpreadPlans([base], [], "2027-01-03"), null); // switched off: nothing moves
  const [p] = autoSpreadPlans([{ ...base, autoSpread: true }], [], "2027-01-03");
  assert.ok(p.tasks.find((t) => t.id !== "r" && t.kind === "study").day >= "2027-01-03");
  assert.deepEqual(p.moved, { day: "2027-01-03", n: 1 });
  assert.equal(autoSpreadPlans([p], [], "2027-01-03"), null); // nothing left over: a second run changes nothing
}

{
  const { placeNew } = await import("../src/planner/plan.ts");
  const plan = { id: "P", exam: "E", examDate: "2027-01-20", start: "2027-01-01", dailyMinutes: 60, offDays: [], revisionShare: 0, mode: "manual", topics: [{ id: "A", title: "A", minutes: 40 }, { id: "N", title: "N", minutes: 50 }], tasks: [{ id: "a", topicId: "A", day: "2027-01-02", kind: "study", minutes: 40 }] };
  const r = placeNew(plan, ["N"], "2027-01-02");
  assert.equal(r.tasks.filter((t) => t.topicId === "N").map((t) => t.day + ":" + t.minutes).join(), "2027-01-02:20,2027-01-03:30"); // 20 min fit on day 1, the rest goes on
  assert.equal(placeNew(r, ["N"], "2027-01-02").tasks.length, r.tasks.length); // nothing left to place
}
{
  const { tickFromSessions, dayKey } = await import("../src/planner/plan.ts");
  const day = dayKey(new Date()), at = Date.now();
  const mk = (id, minutes) => ({ id, topicId: "T", day, kind: "study", minutes });
  const plan = { id: "P", exam: "E", examDate: "2999-01-01", start: day, dailyMinutes: 240, offDays: [], revisionShare: 0, mode: "manual",
    topics: [{ id: "T", title: "L33", minutes: 20, fileId: "f", from: 105, to: 132, ranges: [[105, 106], [124, 127], [132, 132]] }], tasks: [mk("a", 3), mk("b", 11), mk("c", 6)] };
  // pages 105 and 106 read for 40 s each: only part a (p.105) is done; three Focus Lab sessions tick nothing more
  const seen = () => ({ 105: 40, 106: 40 });
  const out = tickFromSessions(plan, [{ topic: "L33", completedAt: at }, { topic: "L33", completedAt: at }, { topic: "L33", completedAt: at }], seen);
  assert.deepEqual(out.tasks.map((t) => !!t.done), [true, false, false]);
  const all = tickFromSessions(plan, [], () => Object.fromEntries([105, 106, 124, 125, 126, 127, 132].map((n) => [n, 31])));
  assert.deepEqual(all.tasks.map((t) => !!t.done), [true, true, true]);
  assert.equal(tickFromSessions(plan, [], () => ({ 105: 10, 106: 10 })).tasks.some((t) => t.done), false); // under 30 s is a skim
}

{
  const { taskPages } = await import("../src/planner/plan.ts");
  const mk = (id, minutes, day) => ({ id, topicId: "T", day, kind: "study", minutes });
  const lab = (plan, t) => taskPages(plan, t).map(([a, b]) => a + "-" + b).join(",");
  const base = { id: "P", exam: "E", examDate: "2999-01-01", start: "2027-01-01", dailyMinutes: 240, offDays: [], revisionShare: 0, mode: "manual" };
  // the owner's L34: three ranges, three parts of 1, 11 and 11 minutes: each part is one range, in the order he listed them
  const l34 = { ...base, topics: [{ id: "T", title: "L34", minutes: 23, from: 84, to: 135, ranges: [[84, 87], [130, 131], [133, 135]] }], tasks: [mk("a", 1, "2027-01-02"), mk("b", 11, "2027-01-02"), mk("c", 11, "2027-01-02")] };
  assert.deepEqual(l34.tasks.map((t) => lab(l34, t)), ["84-87", "130-131", "133-135"]);
  // L33: 3, 11 and 6 minutes
  const l33 = { ...base, topics: [{ id: "T", title: "L33", minutes: 20, from: 105, to: 132, ranges: [[105, 106], [124, 127], [132, 132]] }], tasks: [mk("a", 3, "2027-01-02"), mk("b", 11, "2027-01-03"), mk("c", 6, "2027-01-04")] };
  assert.deepEqual(l33.tasks.map((t) => lab(l33, t)), ["105-106", "124-127", "132-132"]);
  // more parts than ranges: shared by minutes, every part gets a page
  const one = { ...base, topics: [{ id: "T", title: "X", minutes: 30, from: 10, to: 19, ranges: [[10, 19]] }], tasks: [mk("a", 1, "2027-01-02"), mk("b", 14, "2027-01-03"), mk("c", 15, "2027-01-04")] };
  const parts = one.tasks.map((t) => lab(one, t));
  assert.equal(parts[0].split("-")[0], "10"); assert.ok(parts.every((p) => p)); assert.equal(parts[2].split("-")[1], "19");
}

{
  const { alignReviews } = await import("../src/planner/plan.ts");
  const mk = (id, day, kind, extra = {}) => ({ id, topicId: "T", day, kind, minutes: 10, ...extra });
  const plan = { id: "P", exam: "E", examDate: "2999-01-30", start: "2999-01-01", dailyMinutes: 240, offDays: [], revisionShare: 0, mode: "manual", topics: [{ id: "T", title: "L34", minutes: 20 }],
    tasks: [mk("a", "2999-01-02", "study"), mk("b", "2999-01-04", "study"), mk("r", "2999-01-20", "review")] };
  assert.equal(alignReviews(plan, "2999-01-01").tasks.find((t) => t.id === "r").day, "2999-01-07"); // far away: back to 3 days after the last study day
  const mine = { ...plan, tasks: plan.tasks.map((t) => (t.id === "r" ? { ...t, pinned: true } : t)) };
  assert.equal(alignReviews(mine, "2999-01-01"), mine); // placed by hand: left alone
  assert.equal(alignReviews({ ...plan, tasks: plan.tasks.map((t) => (t.id === "r" ? { ...t, done: true } : t)) }, "2999-01-01").tasks.find((t) => t.id === "r").day, "2999-01-20"); // done: kept
}
