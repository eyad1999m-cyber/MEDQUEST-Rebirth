import { supabase } from "./client";

/** Fired on this page when a friend did something that concerns me (request, accept, challenge, room invite). */
export const SOCIAL_EVENT = "medquest.social";

// shortcut: public Realtime channels, so anyone who knows my id can make my app reload its lists (no data travels);
// move to private channels with Realtime authorization if that is ever abused.
const channelOf = (id: string) => `poke:${id}`;

/** Listens for pokes to me; returns the stop function. */
export function listenPokes(me: string) {
  if (!supabase) return () => {};
  const db = supabase;
  const ch = db.channel(channelOf(me)).on("broadcast", { event: "poke" }, () => dispatchEvent(new Event(SOCIAL_EVENT))).subscribe();
  return () => { db.removeChannel(ch); };
}

/** Tells another student's open app to reload now, instead of on its next minute check. */
export function poke(other: string | null | undefined) {
  if (!supabase || !other) return;
  const ch = supabase.channel(channelOf(other));
  ch.httpSend("poke", { at: Date.now() }).catch(() => {}).finally(() => supabase!.removeChannel(ch));
}
