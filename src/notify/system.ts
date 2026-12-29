// Notifications of the device itself (the list that is pulled down on a tablet or phone).
const canAsk = () => typeof Notification !== "undefined";

export async function worker() {
  const reg = await navigator.serviceWorker.register("/notes/sw.js", { scope: "/notes/" }), next = reg.installing ?? reg.waiting;
  if (!reg.active && next)
    await new Promise<void>((done) => next.addEventListener("statechange", () => { if (next.state === "activated" || next.state === "redundant") done(); }));
  return reg;
}
/** Asks for permission; call it from a tap. "missing": this browser has none here (an iPad needs the site on its Home Screen). */
export async function askNotes(): Promise<"granted" | "denied" | "missing"> {
  if (!canAsk() || !("serviceWorker" in navigator)) return "missing";
  if ((await Notification.requestPermission()) !== "granted") return "denied";
  void worker().catch(() => {}); // ready before the first note
  return "granted";
}
/** Shows a note if the student allowed them. A new note replaces the one with the same tag; a tap opens the page `hash`. */
export async function showNote(title: string, body: string, tag?: string, hash = "") {
  if (!canAsk() || Notification.permission !== "granted") return;
  const options = { body, tag, icon: "/icon-192.png", data: { hash } };
  try { await (await worker()).showNotification(title, options); }
  catch { try { new Notification(title, options); } catch { /* phones refuse this form */ } }
}
export async function closeNote(tag: string) {
  try { for (const n of (await (await navigator.serviceWorker.getRegistration("/notes/"))?.getNotifications({ tag })) ?? []) n.close(); } catch { /* nothing to close */ }
}
