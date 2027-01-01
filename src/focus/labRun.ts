import type { StudySession } from "./samples";
// The study room starts the Focus Lab machine through this event, and the lab keeps its running session here so a refresh does not stop it.
export const labStart = "medquest:lab-start";
export type LabStart = { ms: number; session: StudySession };
/** The study room tells the lab machine what its own timer does, so the two stay together. */
export const labSync = "medquest:lab-sync";
export type LabSync = { action: "pause" | "break" | "stop"; ms?: number };
export const labRunKey = "medquest.lab.run.v1", LAB_RUN = "medquest:lab-run"; // the event: it was started, paused or stopped
export const breakRunKey = "medquest.lab.break.v1";
/** When the running break ends; 0 with none, or when it is already over. */
export const readBreakEnd = (storage: Storage, now = Date.now()) => { const end = Number(storage.getItem(breakRunKey)); return end > now ? end : 0; };
/** A running session ends at `end`; a paused one keeps `left` milliseconds. */
export type LabRun = { session: StudySession; end?: number; left?: number; open?: boolean; done?: number }; // done: minutes studied (ms) when this block ends
export function readLabRun(storage: Storage): LabRun | null {
  try {
    const r = JSON.parse(storage.getItem(labRunKey) ?? "null");
    return r && typeof r.session?.id === "string" && typeof r.session.subject === "string" && typeof r.session.topic === "string" && Number.isFinite(r.session.minutes)
      && (Number.isFinite(r.end) || Number.isFinite(r.left)) ? r : null;
  } catch { return null; }
}
