import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Eraser, Highlighter, PenLine, Plus, Trash2, Undo2, X } from "lucide-react";
import { Twice } from "../Twice";
import { trf } from "../hospital/words";
import { tr } from "../i18n";
import type { InkLine, Note } from "./annotations";
import { pressed, ruled, smoothing, steady, type Pt } from "./inkPath";

// The study notebook: lined pages written with the pen beside the book. Every book page has a notebook of its own; each sheet in it is a note.
const W = 1000, H = 1400, K = H / W;
const round = (n: number) => Math.round(n * 10000) / 10000;
type Draw = (key: string, pts: Pt[], color: string, width: number, style?: string, opacity?: number, sharp?: string, press?: number[], tool?: "marker") => ReactNode;
/** How far a spot is from a piece of a line, in shares of the page width. */
function near(q: Pt, a: Pt, b: Pt) {
  const dx = b[0] - a[0], dy = (b[1] - a[1]) * K, px = q[0] - a[0], py = (q[1] - a[1]) * K, len = dx * dx + dy * dy, t = len ? Math.max(0, Math.min(1, (px * dx + py * dy) / len)) : 0;
  return Math.hypot(px - t * dx, py - t * dy);
}
const lineEl = (draw: Draw, key: string, l: InkLine) => draw(key, l.points.map(([x, y]): Pt => [x * W, y * H]), l.color, l.width * W, l.style, l.opacity ?? 1, undefined, l.press, l.tool);

/** A page as a picture: its lines, its margin and what was written. */
export function NotePaper({ ink, draw, id }: { ink: InkLine[]; draw: Draw; id: string }) {
  return <>
    <rect width={W} height={H} fill="#fffdf5" />
    <path d={Array.from({ length: 25 }, (_, i) => `M0 ${120 + i * 50}H${W}`).join("")} stroke="#a9c4ea" strokeWidth={1.5} />
    <path d={`M90 0V${H}`} stroke="#f0a3ad" strokeWidth={2} />
    {ink.map((l, i) => lineEl(draw, `${id}-${i}`, l))}
  </>;
}

export function Notebook({ pages, start, fresh, save, remove, close, draw, pen, using, take }: {
  pages: Note[]; start: Note; fresh: () => Note; save: (n: Note) => void; remove: (id: string) => void; close: () => void;
  draw: Draw; pen: { style: string; feel: number; smooth: number; steady: number; ruler: boolean; opacity: number; size: number; finger: boolean; hl: string; hlW: number; hlStyle: string; hlOp: number };
  /** The tool of the reader's top bar: the notebook writes with the same pen, highlighter and eraser. */
  using: { tool: string; color: string; width: number }; take: (tool: "pen" | "marker" | "erase") => void;
}) {
  const [note, setNote] = useState(start), [live, setLive] = useState<InkLine | null>(null);
  const erase = using.tool === "erase", marking = using.tool === "marker";
  const paper = useRef<SVGSVGElement>(null), now = useRef(note), line = useRef<InkLine | null>(null), hand = useRef<{ id: number; pen: boolean } | null>(null), stylus = useRef(false);
  const past = useRef<InkLine[][]>([]), rubbed = useRef(false);
  const ink = note.ink ?? [], at = pages.findIndex((p) => p.id === note.id), total = pages.length + (at < 0 ? 1 : 0), here = at < 0 ? pages.length : at;
  const show = (n: Note) => { now.current = n; past.current = []; setNote(n); };
  // A blank page is kept only once something is on it.
  const put = (n: Note) => { now.current = n; setNote(n); save(n); };
  const turn = (to: number) => pages[to] && show(pages[to]);

  // The same guard as on the book: a stylus never scrolls, and Safari must not take a short stroke for a tap and wait for a second one.
  useEffect(() => {
    const el = paper.current!, kinds = ["touchstart", "touchmove", "touchend"] as const;
    const hold = (e: TouchEvent) => { if (e.cancelable && (hand.current || [...e.changedTouches].some((t) => (t as Touch & { touchType?: string }).touchType === "stylus"))) e.preventDefault(); };
    kinds.forEach((k) => el.addEventListener(k, hold, { passive: false }));
    return () => kinds.forEach((k) => el.removeEventListener(k, hold));
  }, []);

  const spot = (e: { clientX: number; clientY: number }): Pt => { const r = paper.current!.getBoundingClientRect(); return [round((e.clientX - r.left) / r.width), round((e.clientY - r.top) / r.height)]; };
  function rub([x, y]: Pt) {
    const all = now.current.ink ?? [], left = all.filter((l) => !l.points.some((p, i) => near([x, y], l.points[Math.max(0, i - 1)], p) < pen.size * 0.7 + l.width / 2));
    if (left.length === all.length) return;
    if (!rubbed.current) { rubbed.current = true; past.current.push(all); }
    now.current = { ...now.current, ink: left }; setNote(now.current);
  }
  function down(e: React.PointerEvent) {
    const isPen = e.pointerType === "pen";
    if (e.button > 0 || (e.pointerType === "touch" && (!pen.finger || stylus.current || hand.current))) return;
    if (isPen) stylus.current = true;
    if (hand.current?.pen) finish(); else if (hand.current) { line.current = null; setLive(null); } // the palm came down before the pen
    hand.current = { id: e.pointerId, pen: isPen };
    paper.current!.setPointerCapture(e.pointerId);
    const q = spot(e);
    if (erase) { rubbed.current = false; rub(q); return; }
    // the page is white: a white pen would write nothing anyone can see
    line.current = marking ? { points: [q], tool: "marker", color: pen.hl, width: pen.hlW, style: pen.hlStyle, opacity: pen.hlOp }
      : { points: [q], color: /^#f{3}(f{3})?$/i.test(using.color) ? "#111111" : using.color, width: using.width, style: pen.style, opacity: pen.opacity, ...(isPen && pen.feel ? { press: [pressed(e.pressure, pen.feel)] } : {}) };
    setLive(line.current);
  }
  function move(e: React.PointerEvent) {
    if (hand.current?.id !== e.pointerId) return;
    if (erase) { rub(spot(e)); return; }
    const l = line.current; if (!l) return;
    const seen = e.nativeEvent.getCoalescedEvents?.() ?? [];
    for (const c of seen.length ? seen : [e.nativeEvent]) {
      const q = spot(c), z = l.points[l.points.length - 1];
      if (Math.hypot(q[0] - z[0], (q[1] - z[1]) * K) > 0.0015) { l.points.push(q); l.press?.push(pressed(c.pressure, pen.feel)); }
    }
    setLive({ ...l, points: calm(l.points) });
  }
  const calm = (pts: Pt[]) => steady(pts, ((smoothing[pen.smooth]?.[1] ?? 0) + pen.steady) / paper.current!.getBoundingClientRect().width, K);
  const settle = (pts: Pt[]) => { const r = paper.current!.getBoundingClientRect(); return (pen.ruler && ruled(pts, r.width, r.height)) || calm(pts); };
  function finish() {
    hand.current = null;
    if (rubbed.current) { rubbed.current = false; save(now.current); return; }
    const l = line.current; line.current = null; setLive(null);
    if (!l) return;
    const dot = l.points.length === 1, all = now.current.ink ?? [];
    past.current.push(all);
    put({ ...now.current, ink: [...all, { ...l, points: dot ? [l.points[0], l.points[0]] : settle(l.points), ...(l.press ? { press: dot ? [l.press[0], l.press[0]] : l.press } : {}) }] });
  }
  const up = (e: React.PointerEvent) => { if (hand.current?.id === e.pointerId) finish(); };
  const cancel = (e: React.PointerEvent) => { if (hand.current?.id !== e.pointerId) return; if (!hand.current.pen) line.current = null; finish(); }; // a cancelled touch was a palm
  const written = useMemo(() => <NotePaper ink={ink} draw={draw} id={note.id} />, [note.ink, note.id]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <aside className="notebook" aria-label={tr("Study notebook")}>
      <h3 className="nb-of">{trf("Notebook of page {n}", { n: note.page })}</h3>
      <div className="nb-top">
        <button aria-label={tr("Previous page")} title={tr("Previous page")} disabled={here < 1} onClick={() => turn(here - 1)}><ChevronLeft /></button>
        <b>{here + 1} / {total}</b>
        <button aria-label={tr("Next page")} title={tr("Next page")} disabled={here >= pages.length - 1} onClick={() => turn(here + 1)}><ChevronRight /></button>
        <button aria-label={tr("New notebook page")} title={tr("New notebook page")} disabled={at < 0} onClick={() => show(fresh())}><Plus /></button>
        <span className="reader-spacer" />
        {at >= 0 && <Twice key={note.id} aria-label={tr("Delete this page")} title={tr("Delete this page")} onSure={() => { remove(note.id); const next = pages[at + 1] ?? pages[at - 1]; show(next ?? fresh()); }}><Trash2 /></Twice>}
        <button aria-label={tr("Close")} title={tr("Close")} onClick={close}><X /></button>
      </div>
      <div className="nb-tools">
        {/* a press takes the tool, a second one opens its settings: the same as the top bar */}
        {([["pen", "Pen", PenLine], ["marker", "Highlighter", Highlighter], ["erase", "Eraser", Eraser]] as const).map(([t, l, Icon]) =>
          <button key={t} aria-label={tr(l)} title={tr(l)} aria-pressed={t === "pen" ? !erase && !marking : using.tool === t} onClick={() => take(t)}><Icon /> <small>{tr(l)}</small></button>)}
        <button aria-label={tr("Undo")} title={tr("Undo")} disabled={!past.current.length} onClick={() => { const was = past.current.pop(); if (was) put({ ...now.current, ink: was }); }}><Undo2 /></button>
      </div>
      <input className="nb-title" dir="auto" maxLength={120} aria-label={tr("Page title")} placeholder={tr("Page title")} value={note.body} onChange={(e) => put({ ...now.current, body: e.target.value })} />
      <div className="nb-scroll">
        <svg ref={paper} className={"nb-paper" + (erase ? " erase" : "") + (pen.finger ? " finger" : "")} viewBox={`0 0 ${W} ${H}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel}>
          {written}
          {live && live.points.length > 1 && lineEl(draw, "nb-live", live)}
        </svg>
      </div>
    </aside>
  );
}
