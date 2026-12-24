import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { BookOpen, ChevronLeft, ChevronRight, Eraser, PenLine, Plus, Trash2, Undo2, X } from "lucide-react";
import { trf } from "../hospital/words";
import { tr } from "../i18n";
import type { InkLine, Note } from "./annotations";
import { pressed, smoothing, steady, type Pt } from "./inkPath";

// The study notebook: lined pages written with the pen beside the book. Each page is a note, kept with the book page it was started on.
const W = 1000, H = 1400, K = H / W, inks = ["#1b2540", "#2456d6", "#d8344f", "#1d8a55", "#7a3fd1"], widths = [0.0025, 0.004, 0.007];
const round = (n: number) => Math.round(n * 10000) / 10000;
type Draw = (key: string, pts: Pt[], color: string, width: number, style?: string, opacity?: number, sharp?: string, press?: number[]) => ReactNode;
/** How far a spot is from a piece of a line, in shares of the page width. */
function near(q: Pt, a: Pt, b: Pt) {
  const dx = b[0] - a[0], dy = (b[1] - a[1]) * K, px = q[0] - a[0], py = (q[1] - a[1]) * K, len = dx * dx + dy * dy, t = len ? Math.max(0, Math.min(1, (px * dx + py * dy) / len)) : 0;
  return Math.hypot(px - t * dx, py - t * dy);
}
const lineEl = (draw: Draw, key: string, l: InkLine) => draw(key, l.points.map(([x, y]): Pt => [x * W, y * H]), l.color, l.width * W, l.style, 1, undefined, l.press);

/** A page as a picture: its lines, its margin and what was written. */
export function NotePaper({ ink, draw, id }: { ink: InkLine[]; draw: Draw; id: string }) {
  return <>
    <rect width={W} height={H} fill="#fffdf5" />
    <path d={Array.from({ length: 25 }, (_, i) => `M0 ${120 + i * 50}H${W}`).join("")} stroke="#a9c4ea" strokeWidth={1.5} />
    <path d={`M90 0V${H}`} stroke="#f0a3ad" strokeWidth={2} />
    {ink.map((l, i) => lineEl(draw, `${id}-${i}`, l))}
  </>;
}

export function Notebook({ pages, start, fresh, save, remove, close, go, draw, pen }: {
  pages: Note[]; start: Note; fresh: () => Note; save: (n: Note) => void; remove: (id: string) => void; close: () => void; go: (page: number) => void;
  draw: Draw; pen: { style: string; feel: number; smooth: number; finger: boolean };
}) {
  const [note, setNote] = useState(start), [live, setLive] = useState<InkLine | null>(null);
  const [color, setColor] = useState(inks[0]), [width, setWidth] = useState(widths[1]), [erase, setErase] = useState(false);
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
    const all = now.current.ink ?? [], left = all.filter((l) => !l.points.some((p, i) => near([x, y], l.points[Math.max(0, i - 1)], p) < 0.014));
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
    line.current = { points: [q], color, width, style: pen.style, ...(isPen && pen.feel ? { press: [pressed(e.pressure, pen.feel)] } : {}) };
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
  const calm = (pts: Pt[]) => steady(pts, (smoothing[pen.smooth]?.[1] ?? 0) / paper.current!.getBoundingClientRect().width, K);
  function finish() {
    hand.current = null;
    if (rubbed.current) { rubbed.current = false; save(now.current); return; }
    const l = line.current; line.current = null; setLive(null);
    if (!l) return;
    const dot = l.points.length === 1, all = now.current.ink ?? [];
    past.current.push(all);
    put({ ...now.current, ink: [...all, { ...l, points: dot ? [l.points[0], l.points[0]] : calm(l.points), ...(l.press ? { press: dot ? [l.press[0], l.press[0]] : l.press } : {}) }] });
  }
  const up = (e: React.PointerEvent) => { if (hand.current?.id === e.pointerId) finish(); };
  const cancel = (e: React.PointerEvent) => { if (hand.current?.id !== e.pointerId) return; if (!hand.current.pen) line.current = null; finish(); }; // a cancelled touch was a palm
  const written = useMemo(() => <NotePaper ink={ink} draw={draw} id={note.id} />, [note.ink, note.id]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <aside className="notebook" aria-label={tr("Study notebook")}>
      <div className="nb-top">
        <button aria-label={tr("Previous page")} title={tr("Previous page")} disabled={here < 1} onClick={() => turn(here - 1)}><ChevronLeft /></button>
        <b>{here + 1} / {total}</b>
        <button aria-label={tr("Next page")} title={tr("Next page")} disabled={here >= pages.length - 1} onClick={() => turn(here + 1)}><ChevronRight /></button>
        <button aria-label={tr("New notebook page")} title={tr("New notebook page")} disabled={at < 0} onClick={() => show(fresh())}><Plus /></button>
        <button className="nb-from" title={tr("Go to this page of the book")} onClick={() => go(note.page)}><BookOpen /> {note.page}</button>
        <span className="reader-spacer" />
        {at >= 0 && <button aria-label={tr("Delete this page")} title={tr("Delete this page")} onClick={() => { remove(note.id); const next = pages[at + 1] ?? pages[at - 1]; show(next ?? fresh()); }}><Trash2 /></button>}
        <button aria-label={tr("Close")} title={tr("Close")} onClick={close}><X /></button>
      </div>
      <div className="nb-tools">
        <button aria-label={tr("Pen")} title={tr("Pen")} aria-pressed={!erase} onClick={() => setErase(false)}><PenLine /></button>
        {inks.map((c) => <button key={c} className="ink-swatch" style={{ background: c }} aria-label={trf("Ink colour {c}", { c })} aria-pressed={!erase && c === color} onClick={() => { setColor(c); setErase(false); }} />)}
        {widths.map((x, i) => <button key={x} className="nb-width" aria-label={trf("Width {n}", { n: i + 1 })} aria-pressed={!erase && x === width} onClick={() => { setWidth(x); setErase(false); }}><i style={{ height: 2 + i * 2.5 }} /></button>)}
        <button aria-label={tr("Eraser")} title={tr("Eraser")} aria-pressed={erase} onClick={() => setErase(true)}><Eraser /></button>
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
