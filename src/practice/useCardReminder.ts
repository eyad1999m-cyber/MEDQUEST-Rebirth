import { useEffect, useRef, useState } from "react";
import { playChime } from "../cloud/requests";
import { CARDS_EVENT, readCards } from "./cards";
import { dayKey, dueSummary, readMemory, readReminder, REMINDER_EVENT, shouldNotify, writeMemory } from "./reminders";

/** Watches the flashcards: rings (and chimes) when the reminder rule says so, and returns what the bell should list. */
export function useCardReminder(onFire: () => void) {
  const [due, setDue] = useState<ReturnType<typeof dueSummary>>({ total: 0, groups: [] });
  const fire = useRef(onFire);
  fire.current = onFire;
  useEffect(() => {
    function check() {
      const now = new Date(), r = readReminder(), s = dueSummary(readCards(localStorage), now.getTime()), last = readMemory();
      const reached = !r.time || now.getHours() * 60 + now.getMinutes() >= +r.time.slice(0, 2) * 60 + +r.time.slice(3);
      setDue(r.on && reached ? s : { total: 0, groups: [] });
      if (shouldNotify(r, s.total, now, last)) {
        writeMemory({ day: dayKey(now), count: s.total, at: now.getTime() });
        if (r.sound) playChime();
        fire.current();
      } else if (last && s.total < last.count) writeMemory({ ...last, count: s.total }); // studied some: the next rise counts as new
    }
    check();
    const timer = setInterval(check, 30_000);
    for (const e of [CARDS_EVENT, REMINDER_EVENT, "storage"]) window.addEventListener(e, check);
    return () => { clearInterval(timer); for (const e of [CARDS_EVENT, REMINDER_EVENT, "storage"]) window.removeEventListener(e, check); };
  }, []);
  return due;
}
