// What the Study Plan has to say in the bell: today's open tasks and the days that were left unfinished.
import { backlog, daysBetween, tickFromSessions, type Plan, type TaskKind } from "../planner/plan.ts";

export type PlanDue = { id: string; exam: string; daysLeft: number; tasks: { title: string; kind: TaskKind; minutes: number }[]; minutes: number; missed: number; missedDays: number };
/** Plans whose exam has not passed and that have something open. Finished Focus Lab sessions count as done, as on the Study Plan page. */
export function planDue(plans: Plan[], sessions: { topic: string; completedAt: number }[], today: string): PlanDue[] {
  return plans.filter((p) => p.examDate >= today).flatMap((raw) => {
    const p = tickFromSessions(raw, sessions), late = backlog(p, today), open = p.tasks.filter((t) => t.day === today && !t.done);
    if (!open.length && !late.length) return [];
    return [{
      id: p.id, exam: p.exam, daysLeft: daysBetween(today, p.examDate),
      tasks: open.map((t) => ({ title: p.topics.find((x) => x.id === t.topicId)?.title ?? "", kind: t.kind, minutes: t.minutes })),
      minutes: open.reduce((n, t) => n + t.minutes, 0), missed: late.length, missedDays: new Set(late.map((t) => t.day)).size,
    }];
  });
}
