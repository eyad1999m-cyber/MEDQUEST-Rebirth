import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Lock, Sparkles, Trophy } from "lucide-react";
import { levelOf, MAX_LEVEL, milestones, rankAt } from "./levels";
import { Modal } from "./ui";
import { useWallet } from "./wallet";
import { play } from "./battle/sfx";
import "./levels.css";

const marks = milestones;

/** The whole road, top = level 100 so you can see where it ends: blue up to where you are, a card wherever something opens. */
function Track({ xp }: { xp: number }) {
  const { level, fraction, left } = levelOf(xp), ref = useRef<HTMLDivElement>(null);
  // The dialog is only laid out after showModal(), so scroll to your level on the next frame.
  useEffect(() => {
    const id = requestAnimationFrame(() => { const el = ref.current, row = el?.querySelector<HTMLElement>(".here"); if (el && row) el.scrollTo({ top: row.offsetTop - el.clientHeight / 2 }); });
    return () => cancelAnimationFrame(id);
  }, []);
  const next = [...marks].filter(([l]) => l > level).sort((a, b) => a[0] - b[0])[0];
  return (
    <>
      <p className="lv-sum">
        <b>Level {level}</b> · {rankAt(level)}
        {level < MAX_LEVEL && <> · {left.toLocaleString("en-US")} XP to level {level + 1}{next && <>, then <b>{next[1].join(" + ")}</b> at level {next[0]}</>}</>}
      </p>
      <div className="lv-scroll" ref={ref}>
        <div className="lv-road">
          {Array.from({ length: MAX_LEVEL }, (_, i) => {
            const n = MAX_LEVEL - i, m = marks.get(n), cls = n < level ? "done" : n === level ? "here" : "";
            return (
              <div key={n} className={`lv-row ${cls}` + (m ? " mark" : "") + (n === MAX_LEVEL ? " top" : "")} style={n === level ? { "--p": `${50 + fraction * 50}%` } as CSSProperties : undefined}>
                <span className="lv-dot" />
                <span className="lv-num">Level {n}</span>
                {n === level && <span className="lv-here">You are here</span>}
                {m && <span className="lv-items">{m.map((x) => <span key={x} className={n <= level ? "open" : ""}>{n > level && <Lock />}{x}</span>)}</span>}
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}

/** Wraps anything clickable (the level row, a button): opens the level road. */
export function LevelJourney({ xp, className, children }: { xp: number; className?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className={className} onClick={() => setOpen(true)} title="Your level journey">{children}</button>
      {open && <Modal title="Level journey" close={() => setOpen(false)}><Track xp={xp} /></Modal>}
    </>
  );
}

const seenKey = "medquest.levelseen.v1";
const readSeen = () => { try { const n = Number(localStorage.getItem(seenKey)); return Number.isInteger(n) && n > 0 ? n : null; } catch { return null; } };
const writeSeen = (n: number) => { try { localStorage.setItem(seenKey, String(n)); } catch { /* storage blocked */ } };

/** A celebration the moment the level goes up. First visit just records the level, so nobody gets a fake popup. */
export function LevelUp() {
  const { xp } = useWallet(), lvl = levelOf(xp).level, [shown, setShown] = useState<{ from: number; to: number } | null>(null);
  useEffect(() => {
    const seen = readSeen();
    if (seen === null || lvl < seen) return writeSeen(lvl);
    if (lvl > seen) { writeSeen(lvl); setShown({ from: seen, to: lvl }); play("win"); }
  }, [lvl]);
  if (!shown) return null;
  const opened = [...marks].filter(([l]) => l > shown.from && l <= shown.to).flatMap(([, m]) => m);
  return (
    <div className="lv-up" role="dialog" aria-label={`Level ${shown.to}`} onClick={() => setShown(null)}>
      <div className="lv-burst" aria-hidden>
        {Array.from({ length: 28 }, (_, i) => <i key={i} style={{ "--a": `${(i * 360) / 28}deg`, "--d": `${120 + (i % 4) * 40}px`, "--c": ["#38dfef", "#ffd166", "#7c5cff", "#3ee6a0"][i % 4] } as React.CSSProperties} />)}
      </div>
      <div className="lv-card" onClick={(e) => e.stopPropagation()}>
        <Sparkles />
        <small>LEVEL UP</small>
        <strong>{shown.to}</strong>
        <p>{rankAt(shown.to)}</p>
        {opened.length > 0 && <p className="lv-open"><Trophy /> Unlocked: {opened.join(", ")}</p>}
        <button className="action" onClick={() => setShown(null)}>Keep going</button>
      </div>
    </div>
  );
}
