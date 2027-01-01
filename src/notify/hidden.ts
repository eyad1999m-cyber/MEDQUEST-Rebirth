import { useEffect, useState } from "react";
import { today } from "../planner/plan.ts";
import { soon } from "../others.ts";
import type { PlanDue } from "./plan";

// Bell lines the student closed with ✕, on any device (joined by cloud/marks.ts). The request or challenge itself stays on its own page.
const KEY = "medquest.notices.hidden.v1";
export function readHidden(storage: Pick<Storage, "getItem">): string[] {
  try { const v = JSON.parse(storage.getItem(KEY) ?? "[]"); return Array.isArray(v) ? v.filter((k) => typeof k === "string") : []; } catch { return []; }
}
/** Daily lines (cards, plan) carry their day and come back tomorrow. A friend's line is forgotten once it is gone, so the next one from the same friend shows. */
export const pruneHidden = (hidden: string[], live: string[], day: string) => hidden.filter((k) => (k.startsWith("day:") ? k.startsWith(`day:${day}:`) : live.includes(k)));

const numbered = (list: string[]) => list.map((k, i) => `${k}:${list.slice(0, i).filter((x) => x === k).length}`); // two challenges from one friend are two lines
/** One key per friend line, in the order of each list. More requests than before is a new line. */
export const friendKeys = (l: { requests: number; invites: { name: string }[]; duels: string[]; rooms: { code: number }[]; decks: { id: string }[]; news: { id: string }[] }) => ({
  requests: l.requests ? ["q:" + l.requests] : [], invites: l.invites.map((t) => "t:" + t.name), duels: numbered(l.duels.map((who) => "d:" + who)),
  rooms: l.rooms.map((r) => "r:" + r.code), decks: l.decks.map((d) => "s:" + d.id), news: l.news.map((n) => "n:" + n.id),
});
const daily = (key: string) => `day:${today()}:${key}`;
export const cardKey = (deck: string) => daily("c" + deck), planKey = (id: string) => daily("p" + id), missedKey = (id: string) => daily("m" + id), movedKey = (id: string) => daily("v" + id);
export const studyKeys = (cards: { deck: string }[], plans: PlanDue[]) => [...cards.map((c) => cardKey(c.deck)), ...plans.flatMap((p) => [...(p.missed ? [missedKey(p.id)] : []), ...(p.moved ? [movedKey(p.id)] : []), ...(p.tasks.length ? [planKey(p.id)] : [])])];

/** live: the keys of every friend line now; ready: those lists are loaded. */
export function useHidden(live: string[], ready: boolean, day: string) {
  const [hidden, set] = useState(() => readHidden(localStorage));
  const save = (list: string[]) => { set(list); try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* hidden until the next reload */ } };
  useEffect(() => { // closed on another device
    const read = () => set(readHidden(localStorage));
    addEventListener("medquest:hidden", read);
    return () => removeEventListener("medquest:hidden", read);
  }, []);
  const names = live.join("\n");
  useEffect(() => {
    if (!ready) return;
    const kept = pruneHidden(hidden, live, day);
    if (kept.length < hidden.length) save(kept);
  }, [names, ready, day]); // eslint-disable-line react-hooks/exhaustive-deps
  return { hidden, hide: (key: string) => { save([...hidden, key]); soon(); } };
}
