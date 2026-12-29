// What the Study Plan has to say in the bell: today's open tasks and the days that were left unfinished.
import { backlog, daysBetween, tickFromSessions, type PageSeen, type Plan, type TaskKind } from "../planner/plan.ts";

/** The time of day ("HH:MM") the student wants the plan reminder; "" = as soon as the site is open. */
export const remindKey = "medquest.planner.remind.v1", REMIND_EVENT = "medquest:plan-remind";
export const readRemind = () => { try { return localStorage.getItem(remindKey) ?? ""; } catch { return ""; } };
export const writeRemind = (t: string) => { try { localStorage.setItem(remindKey, t); } catch { /* not saved */ } window.dispatchEvent(new Event(REMIND_EVENT)); };
export const remindReached = (t: string, now = new Date()) => !/^\d\d:\d\d$/.test(t) || now.getHours() * 60 + now.getMinutes() >= +t.slice(0, 2) * 60 + +t.slice(3);

export type PlanDue = { id: string; exam: string; daysLeft: number; tasks: { title: string; kind: TaskKind; minutes: number }[]; minutes: number; missed: number; missedDays: number; moved: number };
/** Plans whose exam has not passed and that have something open. Finished Focus Lab sessions count as done, as on the Study Plan page. */
export function planDue(plans: Plan[], sessions: { topic: string; completedAt: number }[], today: string, seen?: PageSeen): PlanDue[] {
  return plans.filter((p) => p.examDate >= today).flatMap((raw) => {
    const p = tickFromSessions(raw, sessions, seen), late = backlog(p, today), open = p.tasks.filter((t) => t.day === today && !t.done);
    const moved = p.moved?.day === today ? p.moved.n : 0;
    if (!open.length && !late.length && !moved) return [];
    return [{
      id: p.id, exam: p.exam, daysLeft: daysBetween(today, p.examDate),
      tasks: open.map((t) => ({ title: p.topics.find((x) => x.id === t.topicId)?.title ?? "", kind: t.kind, minutes: t.minutes })),
      minutes: open.reduce((n, t) => n + t.minutes, 0), missed: late.length, missedDays: new Set(late.map((t) => t.day)).size, moved,
    }];
  });
}
