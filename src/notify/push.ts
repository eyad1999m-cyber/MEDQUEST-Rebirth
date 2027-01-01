// Keeps the server's list of this device's reminders up to date, so they arrive with MEDQUEST closed.
import { useEffect } from "react";
import { LAB_RUN, readBreakEnd, readLabRun } from "../focus/labRun";
import { readSamples } from "../focus/samples";
import { tr } from "../i18n";
import { readPlans } from "../planner/plan";
import { CARDS_EVENT, readCards } from "../practice/cards";
import { openCards, readReminder, REMINDER_EVENT } from "../practice/reminders";
import { accessToken } from "../tutor/aiAccount";
import { upcoming, type Job } from "./jobs";
import { readRemind, REMIND_EVENT } from "./plan";
import { askNotes, worker } from "./system";

const KEY = "medquest.push.v1", SENT = "medquest.push.sent"; // "off" = the student switched it off; SENT = the last list the server took
const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* asked again next time */ } };
/** A student who already allowed notifications gets them; "off" in Settings stops it. */
export const pushOn = () => typeof Notification !== "undefined" && Notification.permission === "granted" && "PushManager" in globalThis && read(KEY) !== "off";

let sub: PushSubscription | null = null, busy: Promise<boolean> | null = null, again = false;
async function subscribe() {
  if (sub) return sub;
  const { pushManager } = await worker();
  sub = await pushManager.getSubscription();
  if (!sub) {
    const { key } = (await (await fetch("/api/notes")).json()) as { key: string };
    sub = await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  }
  return sub;
}
let trial: Job | null = null; // stays on the list until its time: leaving the app sends the list again
const jobs = () => [...(trial && trial.at > Date.now() ? [trial] : []), ...upcoming({ plans: readPlans(), samples: readSamples(localStorage), planAt: readRemind(), cards: readCards(localStorage), reminder: readReminder(), run: readLabRun(localStorage), breakEnd: readBreakEnd(localStorage) }, tr)];
async function send() {
  const token = accessToken();
  if (!token) return false;
  const body = JSON.stringify({ sub: (await subscribe()).toJSON(), jobs: jobs() });
  if (body === read(SENT)) return true;
  const r = await fetch("/api/notes", { method: "POST", body, keepalive: true, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" } });
  if (r.ok) write(SENT, body);
  return r.ok;
}
/** One at a time; a change that comes meanwhile is sent right after. */
function sync(): Promise<boolean> {
  if (!pushOn()) return Promise.resolve(false);
  if (busy) { again = true; return busy; }
  busy = send().catch(() => false).finally(() => { busy = null; if (again) { again = false; void sync(); } });
  return busy;
}

export async function turnPushOn(): Promise<"on" | "denied" | "missing" | "failed"> {
  const answer = await askNotes();
  if (answer !== "granted") return answer;
  if (!("PushManager" in globalThis)) return "missing";
  write(KEY, "on");
  return (await sync()) ? "on" : "failed";
}
/** Drops this device's address, so nothing more can reach it (also when signing out). */
export async function dropPush() {
  try { localStorage.removeItem(SENT); await (sub ?? (await (await navigator.serviceWorker?.getRegistration("/notes/"))?.pushManager?.getSubscription()))?.unsubscribe(); } catch { /* the push service forgets it by itself */ }
  sub = null;
}
export async function turnPushOff() { write(KEY, "off"); await dropPush(); }
/** A trial note in 10 seconds: time to leave MEDQUEST and hear the device's own sound. */
export async function tryPush() {
  await busy;
  trial = { at: Date.now() + 10_000, tag: "trial", title: "MEDQUEST", body: tr("Notifications work on this device."), hash: "#settings" };
  return sync();
}

export function usePush() {
  useEffect(() => {
    let timer = 0;
    const soon = (ms: number) => () => { clearTimeout(timer); timer = window.setTimeout(sync, ms); };
    const now = soon(300), later = soon(20_000), hidden = () => { if (document.hidden) { clearTimeout(timer); void sync(); } }; // reviewing cards changes the list at every answer
    const tick = setInterval(sync, 5 * 60_000);
    now();
    addEventListener(LAB_RUN, now);
    const slow = [CARDS_EVENT, REMINDER_EVENT, REMIND_EVENT, "storage"];
    slow.forEach((e) => addEventListener(e, later));
    document.addEventListener("visibilitychange", hidden);
    // A tap on a note while MEDQUEST is open (public/notes/sw.js).
    const open = (e: MessageEvent) => {
      const hash = e.data?.medquestOpen;
      if (typeof hash !== "string" || !hash.startsWith("#")) return;
      location.hash = hash;
      if (hash === "#practice") openCards();
    };
    navigator.serviceWorker?.addEventListener("message", open);
    return () => {
      clearTimeout(timer); clearInterval(tick); removeEventListener(LAB_RUN, now);
      slow.forEach((e) => removeEventListener(e, later));
      document.removeEventListener("visibilitychange", hidden); navigator.serviceWorker?.removeEventListener("message", open);
    };
  }, []);
}
