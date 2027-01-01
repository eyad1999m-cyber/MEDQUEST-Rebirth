// The notes a device should show in the coming days, worked out here and kept by the server (worker/notes.ts), which can reach a closed app.
import type { LabRun } from "../focus/labRun.ts";
import { readPageTimes } from "../bookTopics.ts";
import { dayKey, type Plan } from "../planner/plan.ts";
import type { Card } from "../practice/cards.ts";
import { dueSummary, type Reminder } from "../practice/reminders.ts";
import { planDue, type PlanDue } from "./plan.ts";

export type Job = { at: number; tag: string; title: string; body: string; hash: string };
type Words = (text: string) => string;
const DAYS = 7;
export const CARDS_AT = "09:00"; // with no time of the student's own: once a day, in the morning

const fill = (text: string, vars: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, k) => String(vars[k]));
export const planBody = (due: PlanDue[], tr: Words) => {
  const tasks = due.reduce((n, p) => n + p.tasks.length, 0), missed = due.reduce((n, p) => n + p.missed, 0);
  return tasks ? fill(tr("Today: {n} tasks, {m} min"), { n: tasks, m: due.reduce((n, p) => n + p.minutes, 0) }) : fill(tr("Unfinished tasks from past days: {n}"), { n: missed });
};
export const cardsNote = (due: ReturnType<typeof dueSummary>, tr: Words) => ({
  title: due.total === 1 ? tr("1 card to review") : fill(tr("{n} cards to review"), { n: due.total }),
  body: due.groups.slice(0, 3).map((g) => `${g.deck.split("::").pop()} (${g.count})`).join(" · ").slice(0, 300),
});

export type Now = { plans: Plan[]; samples: { topic: string; completedAt: number }[]; planAt: string; cards: Card[]; reminder: Reminder; run: LabRun | null; breakEnd: number };
/** Nothing here is sent if the student does the work first: the list is made again after every change. */
export function upcoming({ plans, samples, planAt, cards, reminder, run, breakEnd }: Now, tr: Words, now = new Date()): Job[] {
  const jobs: Job[] = [];
  const at = (day: number, time: string) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + day, +time.slice(0, 2), +time.slice(3));
  if (run?.end && run.end > now.getTime()) jobs.push({ at: Math.round(run.end / 1000) * 1000, tag: "lab-timer", title: tr("Focus session finished"), body: `${run.session.subject} · ${run.session.topic}`.slice(0, 300), hash: "#focus-lab" });
  if (breakEnd > now.getTime()) jobs.push({ at: Math.round(breakEnd / 1000) * 1000, tag: "lab-timer", title: tr("Break over"), body: tr("Time for the next session."), hash: "#focus-lab" });
  for (let d = 0; d < DAYS; d++) {
    if (/^\d\d:\d\d$/.test(planAt) && at(d, planAt) > now) {
      const due = planDue(plans, samples, dayKey(at(d, planAt)), readPageTimes).filter((p) => p.tasks.length || (!d && p.missed));
      if (due.length) jobs.push({ at: +at(d, planAt), tag: "plan", title: `${tr("Study Plan")}: ${due[0].exam}`.slice(0, 150), body: planBody(due, tr), hash: "#study-plan" });
    }
    const when = at(d, reminder.time || CARDS_AT);
    if (reminder.on && when > now) {
      const due = dueSummary(cards, +when);
      if (due.total) jobs.push({ at: +when, tag: "cards", ...cardsNote(due, tr), hash: "#practice" });
    }
  }
  return jobs;
}
