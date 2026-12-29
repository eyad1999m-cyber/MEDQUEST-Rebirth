import { createContext } from "react";
import type { News } from "../notify/social";

// Friend requests waiting for the signed-in student, for the sidebar and bell badges.
// Kept free of supabase-js so main.tsx can read it without loading the account chunk.
// invites: team invitations waiting (migration 0012), shown in the bell's notifications.
export type TeamInvite = { name: string; invited_by: string | null };
// decks: flashcard decks friends sent me, waiting to be accepted (migration 0018).
export type DeckShare = { id: string; deck_name: string; card_count: number; sender_name: string; sent_at: string };
// duels: names of friends whose challenge waits for my answer (migration 0015).
// rooms: study room invitations waiting (migration 0016).
// news: who passed whom in challenges and teams (src/notify/social.ts); seen() clears it. ready: the lists are loaded.
export type RoomInvite = { code: number; room_name: string; invited_by: string };
export const RequestsContext = createContext<{ count: number; invites: TeamInvite[]; duels: string[]; rooms: RoomInvite[]; decks: DeckShare[]; news: News[]; ready: boolean; seen: () => void; refresh: () => void }>({ count: 0, invites: [], duels: [], rooms: [], decks: [], news: [], ready: false, seen: () => {}, refresh: () => {} });
/** Fired on window when a focus session ends, so the student hears where they stand in the ranking. */
export const SESSION_DONE = "medquest:session-done";
// My chip in a study room (focus or break), sent with each heartbeat so the seat stays mine on other pages.
export const roomStatusKey = "medquest.room.status";
// The Friends page opens on this tab once, when a notification sends the student there.
export const friendsTabKey = "medquest.friends.tab";
/** Call when a notification that leads to Friends is pressed. The event reaches a Friends page that is already open. */
export const openFriendsTab = (tab: "add" | "duels" | "ranking") => { sessionStorage.setItem(friendsTabKey, tab); dispatchEvent(new Event(friendsTabKey)); };

// Soft two-note chime for a new notification, made with Web Audio so no sound file ships.
export function playChime(base = 880) {
  try {
    const ctx = new AudioContext(), now = ctx.currentTime;
    [[base, 0], [base * 1.5, 0.12]].forEach(([f, t]) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sine"; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, now + t);
      g.gain.exponentialRampToValueAtTime(0.18, now + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + t + 0.45);
      o.connect(g).connect(ctx.destination); o.start(now + t); o.stop(now + t + 0.5);
    });
    setTimeout(() => ctx.close(), 900);
  } catch { /* no audio: stay silent */ }
}
