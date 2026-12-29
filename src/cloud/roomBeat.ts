import { listBooks } from "../bookTopics";
import { readLayout } from "../tutor/readerStore";
import { key, supabase, url } from "./client";
import { roomStatusKey } from "./requests";
import { addDone, potionsKey, prize, roomPrizeEvent, timers, type TimerKind } from "./roomTimers";
import { grant } from "../wallet";

// What the student is doing, shown above their seat in a study room (sent with the heartbeat, migration 0017).
export const pageKey = "medquest.room.page"; // JSON { page, hidden }, written by the app shell
const labels: Record<string, string> = {
  "Focus Lab": "In the Focus Lab", "My Studies": "Browsing my studies", Library: "In the library", Practice: "Solving questions",
  Infographics: "Making infographics", "Study Plan": "Planning the studies", "Game Arena": "Playing a game", "My Hospital": "Caring for patients", Dashboard: "On the dashboard",
};
export function activity(storage: Storage = localStorage): string {
  let page = "", hidden = false;
  try { ({ page = "", hidden = false } = JSON.parse(storage.getItem(pageKey) ?? "{}")); } catch { /* unknown page */ }
  if (hidden) return "Away from the page";
  if (page === "Study Room") { const s = (() => { try { return JSON.parse(storage.getItem("medquest.room.topic") ?? "{}").subject?.trim(); } catch { return ""; } })(); return s ? `Studying ${s}` : "Studying in the room"; }
  if (page === "Professor AI") {
    const l = readLayout(), book = l.open && l.lastFile ? listBooks().find((b) => b.fileId === l.lastFile) : null;
    return book ? `Reading ${book.fileName.replace(/\.pdf$/i, "")}` : "Asking Professor AI";
  }
  return labels[page] ?? "Using MEDQUEST";
}
/** The room heartbeat (migration 0036). The server records prizes of finished special timers and hands each out once,
    in the answer, so every beat adds them to the wallet here. */
export async function roomBeat(client: NonNullable<typeof supabase>, status: string, items: string[]) {
  client.auth.getSession().then(({ data }) => { token = data.session?.access_token ?? ""; });
  const { data } = await client.rpc("room_beat", { my_status: status, my_items: items, my_activity: activity() });
  for (const kind of (data ?? []) as TimerKind[]) {
    const z = prize(kind);
    grant(localStorage, { xp: z.xp, coins: z.coins });
    addDone(localStorage, kind);
    if (z.potion) localStorage.setItem(potionsKey, String(Number(localStorage.getItem(potionsKey) ?? 0) + 1));
    dispatchEvent(new CustomEvent(roomPrizeEvent, { detail: `${timers[kind].name} finished! ${z.potion ? "You got a potion for a patient." : `+${z.coins} coins, +${z.xp} XP.`}` }));
  }
}

let token = ""; // kept fresh by each beat, because pagehide gives no time to wait for the session
/** One last beat as the page closes, so the room shows I left within seconds; the seat itself frees after 2 minutes. */
export function leaveBeat(storage: Storage = localStorage) {
  const status = storage.getItem(roomStatusKey);
  if (!status || !token || !url || !key) return;
  fetch(`${url}/rest/v1/rpc/room_heartbeat`, {
    method: "POST", keepalive: true,
    headers: { apikey: key, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ my_status: status, my_items: null, my_activity: "Left MEDQUEST" }),
  }).catch(() => {});
}
