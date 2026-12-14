import { createContext } from "react";

// Friend requests waiting for the signed-in student, for the sidebar and bell badges.
// Kept free of supabase-js so main.tsx can read it without loading the account chunk.
export const RequestsContext = createContext<{ count: number; refresh: () => void }>({ count: 0, refresh: () => {} });
