import { useEffect, useState } from "react";
import { supabase } from "./client";

// Leaderboard prizes and titles (migration 0011).
export type Award = { kind: "week" | "month"; period_start: string; rank: number; coins: number; pills: number; title: string | null };
export type Prize = { kind: "week" | "month"; max_rank: number; coins: number; pills: number; title: string | null };

export const month = (start: string) => new Date(`${start}T12:00:00`).toLocaleDateString("en", { month: "long", year: "numeric" });
export const titleText = (title: string, start: string) => `${title} · ${month(start)}`;

// Adds won coins and pills to the device wallet (the same record and event as src/wallet.ts).
export function creditAwards(storage: Pick<Storage, "getItem" | "setItem">, awards: Award[]) {
  const key = "medquest.rewards.v1";
  let w: Record<string, unknown> = {};
  try { w = JSON.parse(storage.getItem(key) ?? "{}") ?? {}; } catch { /* damaged record: keep the prize anyway */ }
  const n = (v: unknown) => (Number.isInteger(v) && (v as number) >= 0 ? (v as number) : 0);
  const coins = awards.reduce((s, a) => s + a.coins, 0), pills = awards.reduce((s, a) => s + a.pills, 0);
  storage.setItem(key, JSON.stringify({ xp: 0, solved: [], boostUntil: 0, ...w, coins: n(w.coins) + coins, pills: n(w.pills) + pills }));
  if (typeof window !== "undefined") window.dispatchEvent(new Event("medquest:wallet"));
}

// Latest monthly title for each student shown, keyed by student id.
export function useTitles(ids: string[]) {
  const [titles, setTitles] = useState<Record<string, string>>({});
  const key = ids.join(",");
  useEffect(() => {
    if (!supabase || !key) return;
    supabase.rpc("student_titles", { ids: key.split(",") }).then(({ data }) => {
      const out: Record<string, string> = {};
      for (const t of (data ?? []) as { user_id: string; title: string; period_start: string }[])
        out[t.user_id] ??= titleText(t.title, t.period_start);
      setTitles(out);
    });
  }, [key]);
  return titles;
}

export function usePrizes() {
  const [prizes, setPrizes] = useState<Prize[]>([]);
  useEffect(() => {
    supabase?.from("leaderboard_prizes").select("kind, max_rank, coins, pills, title").order("max_rank").then(({ data }) => setPrizes((data ?? []) as Prize[]));
  }, []);
  return prizes;
}
