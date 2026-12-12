import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

// Without both variables MEDQUEST stays local-only. PKCE keeps email links as ?code=
// so the #profile route survives the redirect.
export const supabase =
  url && key ? createClient(url, key, { auth: { flowType: "pkce" } }) : null;
