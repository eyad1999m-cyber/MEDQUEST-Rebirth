// Bell and friend news: what counts as news, and what stays quiet.
import assert from "node:assert/strict";
import { duelNews, rankNews, teamNews } from "../src/notify/social.ts";
import { planDue } from "../src/notify/plan.ts";

const empty = { leads: {}, week: "", told: {}, news: [] };
const duel = (mine, theirs, state = "active") => [{ id: "1", metric: "xp", state, other_name: "Sara", mine, theirs }];
const kinds = (s) => s.news.map((n) => n.kind);

// Challenges: a first lead and a tie are quiet, a change of lead is told once, the end is told once.
let s = duelNews(empty, duel(0, 0), 1);
s = duelNews(s, duel(10, 0), 2); assert.deepEqual(kinds(s), []);
s = duelNews(s, duel(10, 10), 3); assert.deepEqual(kinds(s), []);
s = duelNews(s, duel(10, 25), 4); assert.deepEqual(kinds(s), ["passed-me"]); assert.equal(s.news[0].by, 15);
s = duelNews(s, duel(10, 30), 5); assert.equal(s.news.length, 1);
s = duelNews(s, duel(40, 30), 6); assert.deepEqual(kinds(s), ["passed-them", "passed-me"]);
s = duelNews(s, duel(40, 30, "finished"), 7); assert.equal(kinds(s)[0], "won");
s = duelNews(s, duel(40, 30, "finished"), 8); assert.equal(s.news.length, 3);
assert.deepEqual(kinds(duelNews(empty, duel(5, 9, "finished"), 1)), []); // over before this device saw it running
assert.deepEqual(duelNews(s, [], 9).leads, {}); // cleared challenges are forgotten
assert.equal(duelNews(s, [], 9 * 86_400_000).news.length, 0); // old news goes away

// Teams: one line a day, plus who passed whom; a new week starts clean.
const team = (me, a, b) => [{ id: "T", name: "Owls", rows: [{ id: "me", full_name: "Me", me: true, xp: me }, { id: "a", full_name: "Ali", me: false, xp: a }, { id: "b", full_name: "Mona", me: false, xp: b }] }];
let t = teamNews(empty, team(50, 80, 20), "w1", "d1", 1);
assert.deepEqual(t.news.map((n) => [n.kind, n.rank, n.of, n.who, n.by]), [["team", 2, 3, "Ali", 30]]);
t = teamNews(t, team(50, 80, 20), "w1", "d1", 2); assert.equal(t.news.length, 1);
t = teamNews(t, team(50, 80, 60), "w1", "d1", 3); assert.deepEqual([t.news[0].kind, t.news[0].who, t.news[0].team], ["passed-me", "Mona", "Owls"]);
t = teamNews(t, team(0, 5, 0), "w2", "d2", 4); assert.deepEqual(kinds(t), ["team", "passed-me", "team"]);
assert.deepEqual(kinds(teamNews(empty, [{ id: "T", name: "Solo", rows: [team(1, 0, 0)[0].rows[0]] }], "w", "d", 1)), []); // alone in the team
// Challenges and teams keep out of each other's leads.
assert.deepEqual(Object.keys(teamNews(s, team(1, 0, 0), "w1", "d1", 1).leads).filter((k) => k.startsWith("d:")), ["d:1"]);

// Ranking
const row = (rank, value, name, me = false) => ({ rank, value, full_name: name, me });
assert.deepEqual(rankNews([row(1, 900, "A"), row(2, 700, "B"), row(3, 640, "Me", true)]), { rank: 3, gap: 60, who: "B" });
assert.deepEqual(rankNews([row(1, 900, "Me", true), row(2, 700, "B")]), { rank: 1, gap: 0, who: "" });
assert.deepEqual(rankNews([row(1, 900, "A"), row(1, 900, "Me", true)]), { rank: 1, gap: 0, who: "" }); // tied first
assert.equal(rankNews([row(1, 900, "A"), row(0, 0, "Me", true)]), null); // hidden or no points

// Study Plan
const task = (id, day, done = false) => ({ id, topicId: "x", day, kind: "study", minutes: 30, done });
const plan = { id: "P", exam: "OBG", examDate: "2026-12-30", start: "2026-12-18", dailyMinutes: 60, offDays: [], revisionShare: 0, mode: "auto", topics: [{ id: "x", title: "Fetus", minutes: 90 }], tasks: [task("1", "2026-12-20"), task("2", "2026-12-21"), task("3", "2026-12-22"), task("4", "2026-12-23")] };
const [d] = planDue([plan], [], "2026-12-22");
assert.deepEqual([d.tasks.map((x) => x.title), d.minutes, d.missed, d.missedDays, d.daysLeft], [["Fetus"], 30, 2, 2, 8]);
const at = (day) => ({ topic: "fetus", completedAt: new Date(2026, 11, day, 12).getTime() });
assert.deepEqual(planDue([plan], [at(20), at(21), at(22)], "2026-12-22"), []); // studied in Focus Lab counts as done
assert.deepEqual(planDue([plan], [], "2026-12-31"), []); // the exam passed
console.log("notify ok");

// Closed bell lines: two challenges from one friend are two lines, a finished one is forgotten, daily lines come back tomorrow.
{
  const { friendKeys, pruneHidden, readHidden } = await import("../src/notify/hidden.ts");
  const keys = friendKeys({ requests: 1, invites: [], duels: ["Sara", "Sara"], rooms: [], decks: [], news: [] });
  assert.equal(new Set(keys.duels).size, 2);
  assert.deepEqual(pruneHidden([keys.duels[0], "day:2026-01-01:cX"], keys.duels, "2026-01-01"), [keys.duels[0], "day:2026-01-01:cX"]);
  assert.deepEqual(pruneHidden([keys.duels[0], "day:2026-01-01:cX"], [], "2026-01-02"), []);
  assert.deepEqual(readHidden({ getItem: () => "{broken" }), []);
}
