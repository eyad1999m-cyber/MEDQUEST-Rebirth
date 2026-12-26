import { createClient } from "@supabase/supabase-js";
import { deviceClock } from "./deviceClock";

export const url = import.meta.env.VITE_SUPABASE_URL;
export const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

// Without both variables MEDQUEST stays local-only. PKCE keeps email links as ?code=
// so the #profile route survives the redirect.
export const supabase =
  url && key ? createClient(url, key, {
    auth: { flowType: "pkce" },
    global: { fetch: deviceClock() },
    // The free plan takes 200 live connections. Past that a tab is refused and works by its timers, so it must not keep knocking.
    realtime: { reconnectAfterMs: (tries: number) => [1000, 5000, 30_000][tries - 1] ?? 60_000 },
  }) : null;
