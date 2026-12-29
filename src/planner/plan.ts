// Study planner: an exam date, the topics to cover and the time per day, turned into daily tasks.
// Pure functions plus localStorage, so the algorithm runs in node tests.

/** fileId/ref/from/to link a topic to a book topic in the reader (ref is its id; pages read count as progress). */
export type PlanTopic = { id: string; title: string; minutes: number; fileId?: string; ref?: string; from?: number; to?: number; /** separate page ranges of the same lecture; from/to are the first start and the last end */ ranges?: [number, number][] };
export type TaskKind = "study" | "review" | "revision";
/** day: local date "YYYY-MM-DD". */
/** pinned: the student placed or changed it by hand, so Replan keeps it where it is. */
export type Task = { id: string; topicId: string; day: string; kind: TaskKind; minutes: number; done?: boolean; pinned?: boolean };
/** offDays: weekdays without study, 0 = Sunday. mode "manual": the student places every task. */
export type Plan = {
  id: string; exam: string; examDate: string; start: string; dailyMinutes: number; offDays: number[];
  revisionShare: number; mode: "auto" | "manual"; topics: PlanTopic[]; tasks: Task[];
  /** Days after a lecture is finished on which it is reviewed (when the day has time); missing means REVIEW_AFTER. */
  reviewAfter?: number[];
  /** The student let the plan move unfinished tasks to the coming days by itself; `moved` says what it did today (for the bell). */
  autoSpread?: boolean; moved?: { day: string; n: number };
  /** How fast the student studies: 1 = the book's minutes, 0.75 = faster, 1.4 = slower. Scales study time; missing means 1. */
  pace?: number;
};
/** short: study minutes that did not fit before the revision days; need: minutes per day that would fit them. */
export type Built = { tasks: Task[]; short: number; need: number };

/** Fired on window to set Focus Lab to a planned task. */
export const PLAN_FOCUS = "medquest:plan-focus";
export type PlanFocus = { subject: string; topic: string; minutes: number; fileId?: string; ref?: string; pages?: [number, number][] };

export const MINUTES_PER_PAGE = 3;
export const REVIEW_AFTER = [3];
/** "1, 3, 7" → [1, 3, 7]: whole days 1–60, at most 5, sorted; anything else is dropped. */
export function parseReviewDays(text: string) {
  return [...new Set(text.split(/[^0-9]+/).filter(Boolean).map(Number).filter(n => n >= 1 && n <= 60))].sort((a, b) => a - b).slice(0, 5);
}
const KEY = "medquest.planner.v1";

const pad = (n: number) => String(n).padStart(2, "0");
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseDay = (s: string) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
export const addDays = (s: string, n: number) => { const d = parseDay(s); d.setDate(d.getDate() + n); return dayKey(d); };
export const daysBetween = (a: string, b: string) => Math.round((parseDay(b).getTime() - parseDay(a).getTime()) / 864e5);
export const today = () => dayKey(new Date());
export const newId = (p: string) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/** Study days from start up to the day before the exam, skipping days off. */
export function studyDays(start: string, examDate: string, offDays: number[]) {
  const out: string[] = [];
  for (let d = start; d < examDate && out.length < 1000; d = addDays(d, 1)) if (!offDays.includes(parseDay(d).getDay())) out.push(d);
  return out;
}

/** Fills days in order with items, splitting an item across days when it does not fit. Returns what was left over. */
function pack(items: { topicId: string; minutes: number }[], days: string[], room: Map<string, number>, kind: TaskKind, out: Task[]) {
  let i = 0, left = items[0]?.minutes ?? 0;
  for (const day of days) {
    while (i < items.length && (room.get(day) ?? 0) >= 1) {
      const m = Math.min(left, room.get(day)!);
      out.push({ id: newId("K-"), topicId: items[i].topicId, day, kind, minutes: m });
      room.set(day, room.get(day)! - m);
      left -= m;
      if (left <= 0) { i++; left = items[i]?.minutes ?? 0; }
    }
  }
  return items.slice(i).reduce((s, it, k) => s + (k ? it.minutes : left), 0);
}

/** The "best plan": new topics in order, a short review some days after a topic is finished
 *  (reviewAfter, default 3 days; a review that finds no time before the revision days is left out),
 *  one lighter day a week with no new topic, and the last revisionShare of days for revising everything.
 *  remaining: study minutes still to do per topic (for replanning); missing topics are skipped for study. */
export function buildPlan(p: Pick<Plan, "start" | "examDate" | "dailyMinutes" | "offDays" | "revisionShare" | "topics" | "reviewAfter" | "pace">, remaining?: Record<string, number>, fixed: Task[] = []): Built {
  const days = studyDays(p.start, p.examDate, p.offDays), daily = Math.max(1, Math.round(p.dailyMinutes));
  const revisionCount = days.length < 2 || p.revisionShare <= 0 ? 0 : Math.max(1, Math.round(days.length * p.revisionShare));
  const learn = days.slice(0, days.length - revisionCount), revise = days.slice(learn.length);
  // Tasks kept as they are (done or placed by hand) take their time from their day first.
  const room = new Map(days.map(d => [d, Math.max(0, daily - fixed.filter(t => t.day === d).reduce((a, t) => a + t.minutes, 0))]));
  const tasks: Task[] = [];
  // Reviews are reserved first on their day (or the next learning day with room), so new study fits around them.
  const reviews: { topicId: string; from: string; minutes: number }[] = [];
  const study = p.topics.map(t => ({ topicId: t.id, minutes: Math.round(remaining ? remaining[t.id] ?? 0 : t.minutes * (p.pace ?? 1)) })).filter(t => t.minutes > 0);
  // Every 7th learning day is a lighter buffer day: reviews only.
  const newDays = learn.filter((_, i) => i % 7 !== 6 || learn.length < 7);
  // Walk day by day: place due reviews, then new study in the room left.
  let s = 0, left = study[0]?.minutes ?? 0, todo = study.reduce((a, t) => a + t.minutes, 0);
  for (const day of learn) {
    for (const r of reviews.filter(r => r.from <= day && r.minutes > 0)) {
      const m = Math.min(r.minutes, room.get(day)!);
      if (m < 1) break;
      tasks.push({ id: newId("K-"), topicId: r.topicId, day, kind: "review", minutes: m });
      room.set(day, room.get(day)! - m);
      r.minutes -= m;
    }
    if (!newDays.includes(day)) continue;
    // Even pace: today's share is what is left to study divided by the learning days left; dailyMinutes is only the ceiling.
    let budget = Math.min(room.get(day)!, Math.ceil(todo / newDays.filter(d => d >= day).length));
    while (s < study.length && budget >= 1) {
      const m = Math.min(left, budget);
      tasks.push({ id: newId("K-"), topicId: study[s].topicId, day, kind: "study", minutes: m });
      room.set(day, room.get(day)! - m);
      budget -= m; todo -= m;
      left -= m;
      if (left <= 0) {
        const review = Math.max(10, Math.round(study[s].minutes * 0.1));
        for (const n of p.reviewAfter ?? REVIEW_AFTER) reviews.push({ topicId: study[s].topicId, from: addDays(day, n), minutes: review });
        s++; left = study[s]?.minutes ?? 0;
      }
    }
  }
  const short = s >= study.length ? 0 : left + study.slice(s + 1).reduce((a, t) => a + t.minutes, 0);
  // Revision covers every topic, in proportion to its size.
  const total = p.topics.reduce((a, t) => a + t.minutes, 0);
  // Half of the study time, spread evenly over the revision days (never past the daily time).
  const capacity = Math.min(revise.length * daily, Math.ceil(total * 0.5));
  const share = Math.ceil(capacity / Math.max(1, revise.length));
  const reviseRoom = new Map(revise.map(d => [d, Math.min(room.get(d)!, share)]));
  if (total > 0) pack(p.topics.map(t => ({ topicId: t.id, minutes: Math.max(1, Math.floor(capacity * t.minutes / total)) })), revise, reviseRoom, "revision", tasks);
  const studyTotal = study.reduce((a, t) => a + t.minutes, 0);
  const need = short ? Math.ceil(studyTotal / Math.max(1, newDays.length)) : 0;
  return { tasks: tasks.sort((a, b) => a.day.localeCompare(b.day)), short, need };
}

/** Study minutes done per topic: ticked study tasks. */
export function studied(plan: Plan) {
  const out: Record<string, number> = {};
  for (const t of plan.tasks) if (t.done && t.kind === "study") out[t.topicId] = (out[t.topicId] ?? 0) + t.minutes;
  return out;
}

/** Rebuilds from `from` (today): finished tasks and tasks placed by hand stay; the rest is dropped and what is left of each topic is planned again around them. */
export function replan(plan: Plan, from: string): Built {
  const kept = plan.tasks.filter(t => t.done || t.pinned), placed: Record<string, number> = {};
  for (const t of kept) if (t.kind === "study") placed[t.topicId] = (placed[t.topicId] ?? 0) + t.minutes;
  const remaining = Object.fromEntries(plan.topics.map(t => [t.id, Math.max(0, t.minutes * (plan.pace ?? 1) - (placed[t.id] ?? 0))]));
  const built = buildPlan({ ...plan, start: from > plan.start ? from : plan.start }, remaining, kept);
  return { ...built, tasks: [...kept, ...built.tasks].sort((a, b) => a.day.localeCompare(b.day)) };
}

/** Share of study minutes ticked, 0–1. */
export function covered(plan: Plan) {
  const k = plan.pace ?? 1, total = plan.topics.reduce((a, t) => a + t.minutes * k, 0), done = studied(plan);
  return total ? Math.min(1, plan.topics.reduce((a, t) => a + Math.min(t.minutes * k, done[t.id] ?? 0), 0) / total) : 0;
}

const isDay = (s: unknown) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
const num = (n: unknown) => typeof n === "number" && Number.isFinite(n) && n >= 0;
/** Unfinished tasks from days before `from`: the backlog. */
export const backlog = (plan: Plan, from: string) => plan.tasks.filter(t => !t.done && t.day < from);

/** Study minutes of a topic not yet placed on any day. */
export const unplaced = (plan: Plan, topicId: string) =>
  Math.max(0, (plan.topics.find(t => t.id === topicId)?.minutes ?? 0) - plan.tasks.filter(t => t.topicId === topicId && t.kind === "study").reduce((a, t) => a + t.minutes, 0));

/** Puts what is left of a topic on a day (by hand): as much as that day has room for under the daily time, at least 15 minutes. */
export function placeTopic(plan: Plan, topicId: string, day: string): Plan {
  const left = unplaced(plan, topicId);
  if (!left || !plan.topics.some(t => t.id === topicId)) return plan;
  const used = plan.tasks.filter(t => t.day === day).reduce((a, t) => a + t.minutes, 0);
  const minutes = Math.min(left, Math.max(15, plan.dailyMinutes - used));
  return { ...plan, tasks: [...plan.tasks, { id: newId("K-"), topicId, day, kind: "study" as const, minutes, pinned: true }].sort((a, b) => a.day.localeCompare(b.day)) };
}

/** Puts the study time of new topics on the first days with room (not before `from`), splitting across days when needed. */
export function placeNew(plan: Plan, topicIds: string[], from: string): Plan {
  const days = studyDays(from > plan.start ? from : plan.start, plan.examDate, plan.offDays), tasks = [...plan.tasks], work = { ...plan, tasks };
  for (const topicId of topicIds) {
    let left = unplaced(work, topicId);
    for (const d of days) {
      if (left <= 0) break;
      const room = plan.dailyMinutes - tasks.filter((t) => t.day === d).reduce((a, t) => a + t.minutes, 0);
      if (room < Math.min(15, left)) continue;
      const m = Math.min(left, room);
      tasks.push({ id: newId("K-"), topicId, day: d, kind: "study", minutes: m, ...(plan.mode === "manual" ? { pinned: true } : {}) });
      left -= m;
    }
  }
  return { ...plan, tasks: tasks.sort((a, b) => a.day.localeCompare(b.day)) };
}

export type Move = { taskId: string; day: string; minutes: number };
/** Proposes where the backlog could go: free time on study days from `from` to the exam, never past the daily time.
 *  A task is split across days when needed, in parts of at least 15 minutes. `left` is what found no room. */
export function spreadBacklog(plan: Plan, from: string): { moves: Move[]; left: number } {
  const days = studyDays(from > plan.start ? from : plan.start, plan.examDate, plan.offDays);
  const room = new Map(days.map(d => [d, plan.dailyMinutes - plan.tasks.filter(t => t.day === d).reduce((a, t) => a + t.minutes, 0)]));
  const moves: Move[] = [];
  let left = 0;
  for (const t of backlog(plan, from)) {
    let need = t.minutes;
    for (const d of days) {
      const r = room.get(d)!;
      if (need <= 0) break;
      if (r < Math.min(15, need)) continue;
      const m = Math.min(need, r);
      moves.push({ taskId: t.id, day: d, minutes: m });
      room.set(d, r - m);
      need -= m;
    }
    left += need;
  }
  return { moves, left };
}

/** Moves part (or all) of tasks to other days; what is not moved stays where it was. */
const lastStudyDay = (tasks: Task[], topicId: string) => tasks.filter((x) => x.topicId === topicId && x.kind === "study").reduce((m, x) => (x.day > m ? x.day : m), "");
/** Puts each lecture's open reviews where the rule says: its last study day plus the plan's review gaps (3 days by default), never past the day before the exam.
 *  Reviews the student placed by hand stay unless `force`. Targets before `from` are left alone. */
export function alignReviews(plan: Plan, from: string, topicIds?: Set<string>, force = false): Plan {
  const gaps = plan.reviewAfter ?? REVIEW_AFTER, last = addDays(plan.examDate, -1), where = new Map<string, string>(), byTopic = new Map<string, Task[]>();
  for (const x of plan.tasks) if (x.kind === "review" && !x.done && (force || !x.pinned) && (!topicIds || topicIds.has(x.topicId))) byTopic.set(x.topicId, [...(byTopic.get(x.topicId) ?? []), x]);
  for (const [topicId, list] of byTopic) {
    const done = lastStudyDay(plan.tasks, topicId);
    if (!done) continue;
    list.sort((a, b) => a.day.localeCompare(b.day)).slice(0, gaps.length).forEach((x, i) => {
      const d = addDays(done, gaps[i]), target = d > last ? last : d;
      if (target >= from && target !== x.day) where.set(x.id, target);
    });
  }
  return where.size ? { ...plan, tasks: plan.tasks.map((x) => (where.has(x.id) ? { ...x, day: where.get(x.id)! } : x)).sort((a, b) => a.day.localeCompare(b.day)) } : plan;
}
/** After a lecture's last study day moved, its reviews go with it (3 days after the new last day). */
function followReviews(before: Plan, after: Plan): Plan {
  const moved = new Set(after.topics.map((t) => t.id).filter((id) => lastStudyDay(before.tasks, id) !== lastStudyDay(after.tasks, id)));
  return moved.size ? alignReviews(after, "", moved, true) : after;
}
/** For plans with autoSpread: moves what is left over from earlier days into the coming days, once. Null when nothing changed. */
export function autoSpreadPlans(plans: Plan[], sessions: { topic: string; completedAt: number }[], day: string, seen?: PageSeen): Plan[] | null {
  let changed = false;
  const out = plans.map((raw) => {
    if (!raw.autoSpread || raw.examDate < day) return raw;
    const p = tickFromSessions(raw, sessions, seen), offer = spreadBacklog(p, day);
    if (!offer.moves.length) return raw;
    changed = true;
    return { ...applyMoves(p, offer.moves), moved: { day, n: new Set(offer.moves.map((m) => m.taskId)).size } };
  });
  return changed ? out : null;
}
export function applyMoves(plan: Plan, moves: Move[]): Plan {
  return followReviews(plan, moveStudy(plan, moves));
}
function moveStudy(plan: Plan, moves: Move[]): Plan {
  let tasks = [...plan.tasks];
  for (const mv of moves) {
    const t = tasks.find(x => x.id === mv.taskId), m = Math.round(Math.min(mv.minutes, t?.minutes ?? 0));
    if (!t || m < 1) continue;
    tasks = tasks.filter(x => x !== t);
    if (t.minutes - m > 0) tasks.push({ ...t, minutes: t.minutes - m });
    const same = tasks.find(x => x.day === mv.day && x.topicId === t.topicId && x.kind === t.kind && !x.done);
    tasks = same ? tasks.map(x => (x === same ? { ...x, minutes: x.minutes + m, pinned: true } : x)) : [...tasks, { ...t, id: newId("K-"), day: mv.day, minutes: m, pinned: true }];
  }
  return { ...plan, tasks: tasks.sort((a, b) => a.day.localeCompare(b.day)) };
}

function valid(p: any): p is Plan {
  return p && typeof p.id === "string" && typeof p.exam === "string" && isDay(p.examDate) && isDay(p.start) && num(p.dailyMinutes) &&
    Array.isArray(p.offDays) && p.offDays.every((d: any) => Number.isInteger(d) && d >= 0 && d <= 6) && num(p.revisionShare) &&
    (p.mode === "auto" || p.mode === "manual") &&
    (p.autoSpread === undefined || typeof p.autoSpread === "boolean") &&
    (p.pace === undefined || (num(p.pace) && p.pace >= 0.5 && p.pace <= 2.5)) &&
    (p.reviewAfter === undefined || (Array.isArray(p.reviewAfter) && p.reviewAfter.every((n: any) => Number.isInteger(n) && n >= 1 && n <= 60))) &&
    Array.isArray(p.topics) && p.topics.every((t: any) => t && typeof t.id === "string" && typeof t.title === "string" && num(t.minutes)) &&
    Array.isArray(p.tasks) && p.tasks.every((t: any) => t && typeof t.id === "string" && typeof t.topicId === "string" && isDay(t.day) &&
      ["study", "review", "revision"].includes(t.kind) && num(t.minutes));
}
/** Damaged plans are skipped, not thrown away: the rest still load. */
export function readPlans(storage: Pick<Storage, "getItem"> = localStorage): Plan[] {
  try { const a = JSON.parse(storage.getItem(KEY) ?? "[]"); return Array.isArray(a) ? a.filter(valid) : []; } catch { return []; }
}
export function writePlans(plans: Plan[], storage: Pick<Storage, "setItem"> = localStorage) {
  try { storage.setItem(KEY, JSON.stringify(plans)); return true; } catch { return false; }
}

/** Seconds kept per page of a book (fileId -> page -> seconds). */
export type PageSeen = (fileId: string) => Record<number, number>;
const READ_SECONDS = 30; // a page counts as read after 30 seconds, as in the reader
/** Ticks work that was really done. A study task of a lecture with pages is done when the reader kept 30 seconds on every one of its pages
 *  (never ahead of today). A finished Focus Lab session on the lecture ticks the first open task of that day that is not a paged study task
 *  (a lecture with no pages has no tracker, so its session still ticks its first open task). */
export function tickFromSessions(plan: Plan, sessions: { topic: string; completedAt: number }[], seen?: PageSeen): Plan {
  const tasks = plan.tasks.map(t => ({ ...t })), now = dayKey(new Date());
  let changed = false;
  const pagesRead = (t: Task): boolean | null => {
    const topic = plan.topics.find(x => x.id === t.topicId), pg = taskPages(plan, t);
    if (!seen || !topic?.fileId || !pg.length) return null;
    const secs = seen(topic.fileId);
    return pg.every(([a, b]) => { for (let n = a; n <= b; n++) if (!((secs[n] ?? 0) >= READ_SECONDS)) return false; return true; });
  };
  for (const t of tasks) if (!t.done && t.day <= now && pagesRead(t) === true) { t.done = true; changed = true; }
  for (const s of sessions) {
    const day = dayKey(new Date(s.completedAt)), ids = plan.topics.filter(t => t.title.trim().toLowerCase() === s.topic.trim().toLowerCase()).map(t => t.id);
    const task = tasks.find(t => !t.done && t.day === day && ids.includes(t.topicId) && pagesRead(t) === null);
    if (task) { task.done = true; changed = true; }
  }
  return changed ? { ...plan, tasks } : plan;
}

/** Pace the student's own reading points to: seconds kept on pages of the plan's lectures against the minutes the book's
 *  size gives those pages. times: fileId -> page -> seconds. null until 10 pages are measured (too little to learn from). */
export function learnedPace(plan: Plan, times: Record<string, Record<number, number>>, minPages = 10) {
  let pages = 0, planned = 0, real = 0;
  for (const t of plan.topics) {
    const rs = t.ranges?.length ? t.ranges : t.from && t.to ? [[t.from, t.to]] : [];
    if (!t.fileId || !rs.length) continue;
    const perPage = t.minutes / rs.reduce((a, [x, y]) => a + y - x + 1, 0);
    for (const [x, y] of rs) for (let n = x; n <= y; n++) { const s = times[t.fileId]?.[n]; if (s) { pages++; planned += perPage; real += s / 60; } }
  }
  if (pages < minPages || planned <= 0) return null;
  return Math.round(Math.min(2.5, Math.max(0.5, real / planned)) * 20) / 20;
}

/** The student's own speed from a book's page times (seconds per page in the reader): minutes a page by the median of pages kept open
 *  at least 30 s, and the pace that makes the plan use it (minutes a page over the plan's minutes per page). null under 3 such pages. */
export function measuredPace(times: Record<number, number>, minutesPerPage: number) {
  const m = Object.values(times).filter(s => s >= 30).map(s => s / 60).sort((a, b) => a - b);
  if (m.length < 3 || !(minutesPerPage > 0)) return null;
  const minutes = m[(m.length - 1) >> 1];
  return { pages: m.length, minutes: Math.round(minutes * 10) / 10, pace: Math.round(Math.min(2.5, Math.max(0.5, minutes / minutesPerPage)) * 20) / 20 };
}

/** Moves a task to another day. Open reviews of its lecture follow the lecture's last study day by the same distance. */
export function moveTask(plan: Plan, taskId: string, day: string): Plan {
  const t = plan.tasks.find((x) => x.id === taskId);
  if (!t || t.day === day) return plan;
  return followReviews(plan, { ...plan, tasks: plan.tasks.map((x) => (x.id === taskId ? { ...x, day, pinned: true } : x)) });
}

/** The pages a study task covers: the lecture's pages are shared over its study tasks in day order. Parts end where one of the lecture's page ranges ends
 *  when they can (so each part is whole ranges, in the order the student listed them); otherwise the pages are shared by minutes, each part getting at least one page. [] when the lecture has no pages. */
export function taskPages(plan: Plan, task: Task): [number, number][] {
  const topic = plan.topics.find((x) => x.id === task.topicId);
  const ranges = topic?.ranges?.length ? topic.ranges : topic?.from && topic.to ? [[topic.from, topic.to] as [number, number]] : [];
  const lens = ranges.map(([a, b]) => Math.max(0, Math.min(b - a + 1, 2000)));
  const pages = ranges.flatMap(([a], k) => Array.from({ length: lens[k] }, (_, i) => a + i));
  const mine = plan.tasks.filter((x) => x.topicId === task.topicId && x.kind === "study").sort((a, b) => a.day.localeCompare(b.day) || a.id.localeCompare(b.id));
  const total = mine.reduce((n, x) => n + x.minutes, 0), i = mine.findIndex((x) => x.id === task.id), m = mine.length, P = pages.length;
  if (task.kind !== "study" || !P || !(total > 0) || i < 0) return [];
  // cut[k] = how many pages the first k+1 parts hold
  const ends: number[] = []; // page counts where a range ends (not the last one)
  lens.reduce((n, l, k) => { n += l; if (k < lens.length - 1) ends.push(n); return n; }, 0);
  const cuts: number[] = [];
  let before = 0;
  for (let k = 0; k < m - 1; k++) {
    before += mine[k].minutes;
    const ideal = (P * before) / total, prev = cuts[k - 1] ?? 0, max = P - (m - 1 - k);
    const room = ends.filter((e) => e > prev && e <= max);
    cuts.push(P >= m ? (room.length ? room.reduce((b, e) => (Math.abs(e - ideal) < Math.abs(b - ideal) ? e : b)) : Math.min(max, Math.max(prev + 1, Math.round(ideal)))) : Math.round(ideal));
  }
  const part = pages.slice(i ? cuts[i - 1] : 0, i < m - 1 ? cuts[i] : P);
  const out: [number, number][] = [];
  for (const p of part) { const l = out[out.length - 1]; if (l && p === l[1] + 1) l[1] = p; else out.push([p, p]); }
  return out;
}

/** Reading history of one lecture: reader time on the pages of its ranges (pages kept open 30 s or more only). null when none. */
export function topicReading(t: { from?: number; to?: number; ranges?: [number, number][] }, times: Record<number, number>) {
  const ranges = t.ranges?.length ? t.ranges : t.from && t.to ? [[t.from, t.to]] : [];
  const secs = Object.entries(times).filter(([n, s]) => s >= 30 && ranges.some(([a, b]) => +n >= a && +n <= b)).map(([, s]) => s);
  if (!secs.length) return null;
  const total = secs.reduce((a, s) => a + s, 0) / 60;
  return { pages: secs.length, minutes: Math.round(total), perPage: Math.round((total / secs.length) * 10) / 10 };
}

/** Focus Lab minutes spent on the plan's lectures (session topic = lecture title), per day and per lecture. */
export function focused(plan: Plan, sessions: { topic: string; minutes: number; completedAt: number }[]) {
  const byDay: Record<string, number> = {}, byTopic: Record<string, number> = {};
  const ids = new Map(plan.topics.map(t => [t.title.trim().toLowerCase(), t.id]));
  for (const s of sessions) {
    const id = ids.get(s.topic.trim().toLowerCase()), day = dayKey(new Date(s.completedAt));
    if (!id || day < plan.start || day > plan.examDate || !(s.minutes > 0)) continue;
    byDay[day] = (byDay[day] ?? 0) + s.minutes;
    byTopic[id] = (byTopic[id] ?? 0) + s.minutes;
  }
  return { byDay, byTopic };
}

/** Why a lecture is worth a review now: the student's own rating, or not opened for STALE_DAYS (days: how long). */
export type Idea = { topicId: string; why: "hard" | "half" | "stale"; days: number };
export const STALE_DAYS = 14;
/** Days to leave a lecture alone after a review of it, by reason. */
const GAP = { hard: 2, half: 5, stale: STALE_DAYS };
/** Reviews to suggest, hardest first. known: per topic id, the student's rating and when the lecture was last read or rated (ms).
 *  Nothing is suggested when a review is already planned within the gap, or was ticked done within it. */
export function reviewIdeas(plan: Plan, now: string, known: Record<string, { rate?: "got" | "half" | "hard"; last?: number }>): Idea[] {
  if (now >= plan.examDate) return [];
  const order = ["hard", "half", "stale"];
  return plan.topics.flatMap((t): Idea[] => {
    const { rate, last } = known[t.id] ?? {}, mine = plan.tasks.filter(x => x.topicId === t.id);
    const seen = [...mine.filter(x => x.done).map(x => x.day), ...(last ? [dayKey(new Date(last))] : [])].sort().at(-1), days = seen ? Math.max(0, daysBetween(seen, now)) : 0;
    const why = rate === "hard" || rate === "half" ? rate : days >= STALE_DAYS ? "stale" : null;
    if (!why) return [];
    const near = (d: string) => Math.abs(daysBetween(now, d)) < GAP[why];
    if (mine.some(x => x.kind !== "study" && near(x.day) && (x.done || x.day >= now))) return [];
    return [{ topicId: t.id, why, days }];
  }).sort((a, b) => order.indexOf(a.why) - order.indexOf(b.why) || b.days - a.days);
}
/** Puts the suggested reviews on the plan, each on the first study day with room under the daily time (the emptiest of the next 7 when none has).
 *  Pinned, so Replan keeps them. */
export function addReviews(plan: Plan, ideas: Idea[], now: string): Plan {
  const days = studyDays(now > plan.start ? now : plan.start, plan.examDate, plan.offDays), tasks = [...plan.tasks];
  const load = (d: string) => tasks.filter(t => t.day === d).reduce((a, t) => a + t.minutes, 0);
  for (const i of ideas) {
    const topic = plan.topics.find(t => t.id === i.topicId);
    if (!topic || !days.length) continue;
    const minutes = Math.max(10, Math.round(topic.minutes * (i.why === "hard" ? 0.2 : 0.1)));
    const day = days.find(d => load(d) + minutes <= plan.dailyMinutes) ?? days.slice(0, 7).reduce((a, d) => (load(d) < load(a) ? d : a));
    tasks.push({ id: newId("K-"), topicId: topic.id, day, kind: "review", minutes, pinned: true });
  }
  return { ...plan, tasks: tasks.sort((a, b) => a.day.localeCompare(b.day)) };
}
