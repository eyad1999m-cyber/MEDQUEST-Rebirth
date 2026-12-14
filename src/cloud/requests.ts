import { createContext } from "react";

// Friend requests waiting for the signed-in student, for the sidebar and bell badges.
// Kept free of supabase-js so main.tsx can read it without loading the account chunk.
// invites: team invitations waiting (migration 0012), shown in the bell's notifications.
export type TeamInvite = { name: string; invited_by: string | null };
export const RequestsContext = createContext<{ count: number; invites: TeamInvite[]; refresh: () => void }>({ count: 0, invites: [], refresh: () => {} });
// The Friends page opens on this tab once, when a notification sends the student there.
export const friendsTabKey = "medquest.friends.tab";
