import assert from "node:assert/strict";
const { parseReviewDays, buildPlan, replan, studyDays, covered, readPlans, writePlans, addDays } = await import("../src/planner/plan.ts");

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
console.log("planner ok");
