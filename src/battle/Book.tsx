import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Check, Lock, X } from "lucide-react";
import { tr } from "../i18n";
import { play } from "./sfx";
import "@fontsource/playfair-display/latin-700.css";
import "./bestiary.css";

export type Entry = { id: string; art: ReactNode; name: string; sub: string; tag?: string; feats: [label: string, done: boolean][] };
/** Cover look: leather color plus a picture pressed into it in gold (one frame, or the first of a 4-frame strip). */
export type Cover = { skin: "burgundy" | "navy"; emblem: string; strip?: boolean };

const media = (q: string) => () => useSyncExternalStore((f) => { const m = matchMedia(q); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, () => matchMedia(q).matches);
const useNarrow = media("(max-width:640px)"), useStill = media("(prefers-reduced-motion:reduce)");

function CoverArt({ title, cover }: { title: string; cover: Cover }) {
  return (
    <span className={`tome-front ${cover.skin}`}>
      {[0, 1, 2, 3].map((i) => <svg key={i} className={`tome-corner c${i}`} viewBox="0 0 40 40" aria-hidden="true"><path d="M2 38V8q0-6 6-6h30M8 32V14q0-6 6-6h18M8 8q12 0 12 12M14 20q0-6 6-6M20 20q6 0 6-6" /></svg>)}
      <span className={`tome-emblem${cover.strip ? " strip" : ""}`} style={{ "--emblem": `url(${cover.emblem})` } as CSSProperties} />
      <b>{tr(title)}</b>
      <i>MEDQUEST</i>
    </span>
  );
}

function Page({ entry, no }: { entry?: Entry; no: number }) {
  return (
    <div className="tome-page" dir={document.documentElement.dir}>
      {entry ? <>
        <div className="tome-art">{entry.art}</div>
        <h3>{entry.name}</h3>
        <p>{entry.sub}</p>
        {entry.tag && <b className={`tome-tag ${entry.tag.toLowerCase()}`}>{tr(entry.tag)}</b>}
        <ul>{entry.feats.map(([label, done]) => <li key={label} className={done ? "done" : ""}>{done ? <Check aria-hidden /> : <Lock aria-hidden />}<span>{tr(label)}</span><span className="sr-only">{tr(done ? "Done" : "Locked")}</span></li>)}</ul>
      </> : <p className="tome-blank">{tr("More pages coming.")}</p>}
      <small className="tome-no">{no}</small>
    </div>
  );
}

// The turning sheet is cut into strips hinged to one another, so it bends like paper instead of swinging like a door.
const STRIPS = 8;
function Strip({ i, front, back }: { i: number; front: ReactNode; back: ReactNode }) {
  return (
    <div className="tome-strip">
      <div className="tome-face front"><div style={{ "--i": i } as CSSProperties}>{front}</div></div>
      <div className="tome-face back"><div style={{ "--i": i } as CSSProperties}>{back}</div></div>
      {i + 1 < STRIPS && <Strip i={i + 1} front={front} back={back} />}
    </div>
  );
}

/** A small closed book; pressing it opens it large, two entries to a spread (one on a phone), each with its achievements underneath. */
export function Book({ id, title, entries, note, cover }: { id: string; title: string; entries: Entry[]; note: string; cover: Cover }) {
  const [phase, setPhase] = useState<"closed" | "opening" | "open" | "closing">("closed"), [at, setAt] = useState(0), [turn, setTurn] = useState<1 | -1 | 0>(0);
  const ref = useRef<HTMLDialogElement>(null), per = useNarrow() ? 1 : 2, still = useStill();
  const spreads = Math.ceil(entries.length / per), spread = Math.min(at, spreads - 1), rtl = document.documentElement.dir === "rtl";
  const feats = entries.flatMap((e) => e.feats), done = feats.filter(([, d]) => d).length;
  useEffect(() => { if (phase === "opening") ref.current?.showModal(); if (phase === "closed") ref.current?.close(); }, [phase]);

  const open = () => { play("page"); setPhase(still ? "open" : "opening"); if (still) ref.current?.showModal(); };
  const close = () => { setTurn(0); play("page"); setPhase(still || phase !== "open" ? "closed" : "closing"); };
  function flip(by: 1 | -1) {
    if (turn || phase !== "open" || spread + by < 0 || spread + by >= spreads) return;
    play("page");
    if (still) setAt(spread + by); else { setAt(spread); setTurn(by); }
  }
  const endTurn = () => { setAt(spread + turn); setTurn(0); };
  // side 0 is the page read first. On a phone only one page shows, and the back of a sheet is blank paper.
  const page = (s: number, side: number) => { const n = s * per + side; return <Page entry={entries[n]} no={n + 1} />; };
  const low = turn < 0 ? spread - 1 : spread, high = turn > 0 ? spread + 1 : spread; // the turning sheet lies between these two spreads
  const first = per === 2 ? page(low, 0) : null, last = page(high, per - 1);
  const moving = phase === "opening" || phase === "closing";
  const settled = () => setPhase(phase === "opening" ? "open" : "closed");

  return (
    <section className="bestiary">
      <button type="button" className="tome-closed" aria-haspopup="dialog" aria-label={`${tr("Open book")}: ${tr(title)}`} onClick={open}>
        <span className="tome-solid"><CoverArt title={title} cover={cover} /></span>
      </button>
      <h2 id={id}>{tr(title)}</h2>
      <p>{done} / {feats.length} {tr("achievements")}</p>
      <dialog ref={ref} className={`tome-dialog ${phase}`} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); close(); }} onClick={(e) => e.target === e.currentTarget && close()}
        onKeyDown={(e) => { if (e.key === "ArrowRight") flip(rtl ? -1 : 1); if (e.key === "ArrowLeft") flip(rtl ? 1 : -1); }}>
        {phase !== "closed" && <>
          <button type="button" className="tome-x" aria-label={tr("Close")} onClick={close}><X /></button>
          <div className={`tome ${cover.skin}${per === 1 ? " single" : ""}${rtl ? " rtl" : ""}`} dir="ltr" style={{ "--read": spread / Math.max(1, spreads - 1) } as CSSProperties}>
            <div className="tome-half first">{first}</div>
            <div className="tome-half last" onClick={() => flip(1)}>{last}</div>
            {turn !== 0 && (
              <div className={`tome-leaf${turn < 0 ? " back" : ""}`} aria-hidden="true" onAnimationEnd={(e) => e.target === e.currentTarget && endTurn()}>
                <Strip i={0} front={page(low, per - 1)} back={per === 2 ? page(high, 0) : <div className="tome-page" />} />
              </div>
            )}
            {moving && (
              <div className="tome-cover" onAnimationEnd={(e) => e.target === e.currentTarget && settled()}>
                <div className="tome-face front"><CoverArt title={title} cover={cover} /></div>
                <div className="tome-face back"><div className="tome-half first">{first ?? <div className="tome-page" />}</div></div>
              </div>
            )}
          </div>
          <p className="tome-turn">
            <button type="button" aria-label={tr("Previous page")} disabled={!spread} onClick={() => flip(-1)}><ArrowLeft /></button>
            <bdi dir="ltr">{spread + 1} / {spreads}</bdi>
            <button type="button" aria-label={tr("Next page")} disabled={spread + 1 >= spreads} onClick={() => flip(1)}><ArrowRight /></button>
          </p>
          <p className="tome-note">{tr(note)}</p>
        </>}
      </dialog>
    </section>
  );
}
