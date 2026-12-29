import { useEffect, useState } from "react";
import { readClaimed } from "./missions/missions.ts";

// Gift: the campus card background, earned by finishing the first week of weekly challenges
// (claiming a weekly set bonus). Kept apart from the mission claims, which are pruned after 21 days.
const key = "medquest.gift.campus.v1";
type Store = Pick<Storage, "getItem" | "setItem">;
export function hasCampusGift(s: Store) {
  try { if (s.getItem(key) === "1") return true; } catch { return false; }
  if (!readClaimed(s).some((id) => /^weekly:[^:]+:bonus$/.test(id))) return false;
  try { s.setItem(key, "1"); } catch { /* storage blocked: still earned for this visit */ }
  return true;
}
export function useCampusGift() {
  const [has, set] = useState(() => hasCampusGift(localStorage));
  useEffect(() => {
    const sync = () => set(hasCampusGift(localStorage));
    for (const e of ["medquest:missions", "storage"]) addEventListener(e, sync);
    return () => { for (const e of ["medquest:missions", "storage"]) removeEventListener(e, sync); };
  }, []);
  return has;
}
const seenKey = "medquest.gift.campus.seen.v1";
export const giftSeen = () => { try { return localStorage.getItem(seenKey) === "1"; } catch { return true; } };
export const markGiftSeen = () => { try { localStorage.setItem(seenKey, "1"); } catch { /* storage blocked */ } };
