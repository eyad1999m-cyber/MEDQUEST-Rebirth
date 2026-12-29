import { supabase } from "./client";

/** Fired on this page when a friend did something that concerns me (request, accept, challenge, room invite). */
export const SOCIAL_EVENT = "medquest.social";
/** Fired on this page when someone in my study room changed something (timer, status, theme, joined or left). */
export const ROOM_EVENT = "medquest.room.changed";

// shortcut: public Realtime channels, so anyone who knows my id can make my app reload its lists (no data travels);
// move to private channels with Realtime authorization if that is ever abused.
const channelOf = (id: string) => `poke:${id}`;

/** Listens for pokes to me; returns the stop function. */
export function listenPokes(me: string) {
  if (!supabase) return () => {};
  const db = supabase;
  const ch = db.channel(channelOf(me)).on("broadcast", { event: "poke" }, () => dispatchEvent(new Event(SOCIAL_EVENT)))
    .on("broadcast", { event: "room" }, () => dispatchEvent(new Event(ROOM_EVENT))).subscribe();
  return () => { db.removeChannel(ch); };
}

/** Tells another student's open app to reload now, instead of on its next check. */
export function poke(other: string | null | undefined, event: "poke" | "room" = "poke") {
  if (!supabase || !other) return;
  const ch = supabase.channel(channelOf(other));
  ch.httpSend(event, { at: Date.now() }).catch(() => {}).finally(() => supabase!.removeChannel(ch));
}
