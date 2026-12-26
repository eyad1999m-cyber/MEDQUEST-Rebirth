import { Lock } from "lucide-react";
import { readDone, timerKinds, timers } from "../cloud/roomTimers";
import { readRecord } from "./achievements";
import { Book } from "./Book";
import { medal, monsters, readDefeats } from "./fight";
import { tr } from "../i18n";

// Profile section: a book of monsters and a book of study room timers, three achievements each.
export type BookData = { wins: ReturnType<typeof readDefeats>; record: ReturnType<typeof readRecord>; done: ReturnType<typeof readDone> };
export const readBooks = (): BookData => ({ wins: readDefeats(localStorage), record: readRecord(localStorage), done: readDone(localStorage) });

/** `data` shows another student's books; left out, the player's own. */
export function Bestiary({ data = readBooks() }: { data?: BookData }) {
  const { wins, record, done } = data;
  return (
    <div className="bestiary-shelf">
      <Book id="bestiary-title" title={tr("Bestiary")} cover="bestiary" note="The last two need a fight of 5 questions or more. Counted on this device."
        entries={monsters.map((m) => {
          const n = wins[m.id] ?? 0, name = n ? m.name : "???";
          return {
            id: m.id, name, sub: `${tr(m.rank)} · ${n} ${tr(n === 1 ? "win" : "wins")}`, tag: medal(n) ?? undefined,
            art: m.art ? <span className={`tome-beast${n ? "" : " unmet"}`} style={{ backgroundImage: `url(./battle/${m.id}-idle.webp)` }} role="img" aria-label={n ? name : tr("Undefeated monster")} /> : <Lock />,
            feats: [["Defeat it", n > 0], ["Win without taking damage", !!record.flawlessBy[m.id]], ["Win without a helper", !!record.soloBy[m.id]]],
          };
        })} />
      <Book id="timer-book-title" title={tr("Timer book")} cover="timer" note="Finishes are counted on this device, from now on."
        entries={timerKinds.map((k) => {
          const t = timers[k], n = done[k] ?? 0;
          return {
            id: k, name: tr(t.name), sub: `${t.goal} ${tr("min")} · ${tr(t.reward)} · ${tr(t.players)}`,
            art: <img decoding="async" className={n ? "" : "unmet"} src={`./study-room/timers/${k}-7.webp`} alt="" />,
            feats: [["Finish it once", n >= 1], ["Finish it 5 times", n >= 5], ["Finish it 15 times", n >= 15]],
          };
        })} />
    </div>
  );
}
