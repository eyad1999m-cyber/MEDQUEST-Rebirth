import { createContext } from "react";

// The signed-in student's card row (migration 0002). Kept free of supabase-js so the
// Profile page can read it without loading the account chunk.
export type Card = {
  student_no: number;
  full_name: string;
  gender: "male" | "female";
  academic_year: number;
  university: string | null;
  specialization: string | null;
  avatar: Record<string, unknown>;
  created_at: string;
  is_admin: boolean; // migration 0003; set by SQL only, unlocks test tools
};
export const cardColumns = "student_no, full_name, gender, academic_year, university, specialization, avatar, created_at, is_admin";
export type CardDetails = Pick<Card, "specialization" | "university">;
export const CardContext = createContext<{
  card: Card;
  email: string;
  signOut: () => void;
  saveAvatar: (avatar: object) => void;
  /** Resolves to an error message, or null once saved. */
  saveDetails: (details: CardDetails) => Promise<string | null>;
} | null>(null);
// Player ID as on the owner's card design: MQ-000001.
export const playerId = (no: number) => `MQ-${String(no).padStart(6, "0")}`;
