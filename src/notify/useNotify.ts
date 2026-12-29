import { useEffect, useRef, useState } from "react";
import { readSamples } from "../focus/samples";
import { readPageTimes } from "../bookTopics";
import { autoSpreadPlans, readPlans, today, writePlans } from "../planner/plan";
import { allLog } from "../stats";
import { heardFromAccount } from "../others";
import { bonusId, missions, readClaimed } from "../missions/missions";
import { rows } from "../achievements/engine";
import { achievements as battleRows, readRecord } from "../battle/achievements";
import { monsters } from "../battle/fight";
import { playNotice } from "./sounds";
import { planDue, readRemind, REMIND_EVENT, remindReached, type PlanDue } from "./plan";
import { showNote } from "./system";
import { planBody } from "./jobs";
import { tr } from "../i18n";

// What was already told, so a reload stays quiet: the day of the plan sound, and how many requests were waiting.
const KEY = "medquest.notified.v1";
type Told = { plan?: string; friend?: number; cards?: number };
const readTold = (): Told => { try { return JSON.parse(localStorage.getItem(KEY) ?? "{}") ?? {}; } catch { return {}; } };
const writeTold = (t: Told) => { try { localStorage.setItem(KEY, JSON.stringify({ ...readTold(), ...t })); } catch { /* tell again next time */ } };

/** Runs `tell` when more is waiting than last time, also when it came while the site was closed. ready: the count is loaded. */
export function useMore(kind: "friend" | "cards", count: number, ready: boolean, tell: () => void) {
  useEffect(() => {
    if (!ready) return;
    if (count > (readTold()[kind] ?? 0)) tell();
    writeTold({ [kind]: count });
  }, [count, ready]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Runs `read` now, every 30 s and on the given events; re-renders only when the answer changes. */
function useWatch<T>(read: () => T, start: T, events: string[]) {
  const [value, set] = useState(start), last = useRef("");
  useEffect(() => {
    let soon = 0;
    const check = () => { try { const v = read(), text = JSON.stringify(v); if (text !== last.current) { last.current = text; set(v); } } catch { /* damaged storage: keep the old answer */ } };
    const later = () => { clearTimeout(soon); soon = window.setTimeout(check, 300); };
    check();
    const timer = setInterval(check, 30_000), all = [...events, "storage", "hashchange", "focus"];
    all.forEach((e) => addEventListener(e, later));
    return () => { clearInterval(timer); clearTimeout(soon); all.forEach((e) => removeEventListener(e, later)); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return value;
}

/** Study Plan lines for the bell. Rings once a day, with its own sound when an earlier day was left unfinished. */
export function usePlanDue(ring: () => void): PlanDue[] {
  // Nothing is told before the student's reminder time of the day (none set: as soon as the site is open).
  const due = useWatch(() => {
    const plans = readPlans(), samples = readSamples(localStorage), moved = heardFromAccount(localStorage) ? autoSpreadPlans(plans, samples, today(), readPageTimes) : null;
    if (moved) writePlans(moved);
    return remindReached(readRemind()) ? planDue(moved ?? plans, samples, today(), readPageTimes) : [];
  }, [], [REMIND_EVENT]);
  useEffect(() => {
    if (!due.length || readTold().plan === today()) return;
    writeTold({ plan: today() });
    playNotice(due.some((p) => p.missed || p.moved) ? "missed" : "plan");
    void showNote(tr("Study Plan") + ": " + due[0].exam, planBody(due, tr), "plan", "#study-plan");
    ring();
  }, [due]); // eslint-disable-line react-hooks/exhaustive-deps
  return due;
}

/** Finished missions and achievement stars whose reward was not taken yet, for the red numbers in the sidebar. */
export function useReady() {
  return useWatch(() => {
    const now = new Date(), log = allLog(localStorage), samples = readSamples(localStorage), claimed = readClaimed(localStorage);
    const waiting = (period: "daily" | "weekly") => {
      const list = missions(period, log, samples, claimed, now), all = list.every((m) => m.claimed) && !claimed.includes(bonusId(period, now));
      return list.filter((m) => m.done && !m.claimed).length + (all ? 1 : 0);
    };
    const stars = [...rows(localStorage), ...battleRows(readRecord(localStorage), monsters)].reduce((n, a) => n + Math.max(0, a.stars - a.claimed), 0);
    return { Missions: waiting("daily") + waiting("weekly"), Achievements: stars } as Record<string, number>;
  }, {} as Record<string, number>, ["medquest:missions", "medquest:wallet", "medquest:ach", "medquest:cards"]);
}
