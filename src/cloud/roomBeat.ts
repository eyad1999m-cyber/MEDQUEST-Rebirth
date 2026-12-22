import { listBooks } from "../bookTopics";
import { readLayout } from "../tutor/readerStore";
import type { supabase } from "./client";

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
let noActivity = false; // the server has no 0017 yet
let noChairs = false; // the server has no 0019 yet: its items check rejects chair-<id>
/** The room heartbeat with the activity label; falls back to the old call when the server has no 0017. */
export async function roomBeat(client: NonNullable<typeof supabase>, status: string, items: string[]): ReturnType<typeof beat> {
  const r = await beat(client, status, noChairs ? items.filter((i) => !i.startsWith("chair-")) : items);
  if (!r.error || noChairs || !/items_check/.test(r.error.message)) return r;
  noChairs = true;
  return beat(client, status, items.filter((i) => !i.startsWith("chair-")));
}
async function beat(client: NonNullable<typeof supabase>, status: string, items: string[]) {
  if (!noActivity) {
    const r = await client.rpc("room_heartbeat", { my_status: status, my_items: items, my_activity: activity() });
    if (!r.error || !/room_heartbeat/.test(r.error.message)) return r;
    noActivity = true;
  }
  return client.rpc("room_heartbeat", { my_status: status, my_items: items });
}
