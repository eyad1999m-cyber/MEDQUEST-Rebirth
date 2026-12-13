import { useEffect, useMemo, useState } from "react";
import { readSamples } from "../focus/samples";
import { readLog } from "../stats";
import { dayKey, missions, nextReset, readClaimed, type Period } from "./missions";

// Live missions for both periods, refreshed on any activity, claim, other tab, or reset; `now` ticks each second for the timers.
export function useMissions() {
  const [now, setNow] = useState(() => Date.now()), [version, setVersion] = useState(0);
  useEffect(() => {
    const bump = () => setVersion((v) => v + 1), tick = setInterval(() => setNow(Date.now()), 1000);
    for (const e of ["medquest:missions", "medquest:wallet", "storage"]) window.addEventListener(e, bump);
    return () => { clearInterval(tick); for (const e of ["medquest:missions", "medquest:wallet", "storage"]) window.removeEventListener(e, bump); };
  }, []);
  const day = dayKey(new Date(now));
  const lists = useMemo(() => {
    const log = readLog(localStorage), samples = readSamples(localStorage), claimed = readClaimed(localStorage), at = new Date();
    return { daily: missions("daily", log, samples, claimed, at), weekly: missions("weekly", log, samples, claimed, at), claimed };
  }, [version, day]); // eslint-disable-line react-hooks/exhaustive-deps
  const left = (p: Period) => Math.max(0, nextReset(p, new Date(now)) - now);
  return { ...lists, left, refresh: () => setVersion((v) => v + 1) };
}

export function countdown(ms: number) {
  const s = Math.floor(ms / 1000), d = Math.floor(s / 86400), pad = (n: number) => String(n).padStart(2, "0");
  const hms = `${pad(Math.floor((s % 86400) / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
  return d ? `${d}d ${hms}` : hms;
}
