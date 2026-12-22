import { useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Check, Lock } from "lucide-react";
import { tr } from "../i18n";
import "./bestiary.css";

export type Entry = { id: string; art: ReactNode; name: string; sub: string; tag?: string; feats: [label: string, done: boolean][] };

/** An open book, two entries to a spread, each with its achievements underneath. */
export function Book({ id, title, entries, note }: { id: string; title: string; entries: Entry[]; note: string }) {
  const [at, setAt] = useState(0), spreads = Math.ceil(entries.length / 2);
  return (
    <section className="bestiary" aria-labelledby={id}>
      <h2 id={id}>{tr(title)}</h2>
      <div className="tome">
        {[0, 1].map((side) => {
          const e = entries[at * 2 + side];
          return (
            <div key={`${at}-${side}`} className="tome-page">
              {e ? <>
                <div className="tome-art">{e.art}</div>
                <h3>{e.name}</h3>
                <p>{e.sub}</p>
                {e.tag && <b className={`tome-tag ${e.tag.toLowerCase()}`}>{tr(e.tag)}</b>}
                <ul>{e.feats.map(([label, done]) => <li key={label} className={done ? "done" : ""}>{done ? <Check aria-hidden /> : <Lock aria-hidden />}<span>{tr(label)}</span><span className="sr-only">{tr(done ? "Done" : "Locked")}</span></li>)}</ul>
              </> : <p className="tome-blank">{tr("More pages coming.")}</p>}
            </div>
          );
        })}
      </div>
      <p className="tome-turn">
        <button type="button" aria-label={tr("Previous page")} disabled={!at} onClick={() => setAt(at - 1)}><ArrowLeft /></button>
        <bdi dir="ltr">{at + 1} / {spreads}</bdi>
        <button type="button" aria-label={tr("Next page")} disabled={at + 1 >= spreads} onClick={() => setAt(at + 1)}><ArrowRight /></button>
      </p>
      <p className="avatar-note">{tr(note)}</p>
    </section>
  );
}
