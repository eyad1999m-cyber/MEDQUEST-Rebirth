import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Eraser, Highlighter, ImagePlus, Move, PenLine, Plus, Trash2, Undo2, X, ZoomIn, ZoomOut } from "lucide-react";
import { usePinch } from "../infographics/pan";
import { Twice } from "../Twice";
import { trf } from "../hospital/words";
import { tr } from "../i18n";
import { shrinkImage } from "../practice/cardImage";
import type { InkLine, Note, Pic } from "./annotations";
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
export function NotePaper({ ink, pics, draw, id }: { ink: InkLine[]; pics?: Pic[]; draw: Draw; id: string }) {
  return <>
    <rect width={W} height={H} fill="#fffdf5" />
    <path d={Array.from({ length: 25 }, (_, i) => `M0 ${120 + i * 50}H${W}`).join("")} stroke="#a9c4ea" strokeWidth={1.5} />
    <path d={`M90 0V${H}`} stroke="#f0a3ad" strokeWidth={2} />
    {pics?.map((p, i) => <image key={i} href={p.src} x={p.x * W} y={p.y * H} width={p.w * W} height={p.h * H} preserveAspectRatio="none" />)}
    {ink.map((l, i) => lineEl(draw, `${id}-${i}`, l))}
  </>;
}

export function Notebook({ pages, start, fresh, save, remove, close, draw, pen, using, take, incoming, taken }: {
  incoming?: File | null; taken?: () => void;
  pages: Note[]; start: Note; fresh: () => Note; save: (n: Note) => void; remove: (id: string) => void; close: () => void;
  draw: Draw; pen: { style: string; feel: number; smooth: number; steady: number; ruler: boolean; opacity: number; size: number; finger: boolean; hl: string; hlW: number; hlStyle: string; hlOp: number };
  /** The tool of the reader's top bar: the notebook writes with the same pen, highlighter and eraser. */
  using: { tool: string; color: string; width: number }; take: (tool: "pen" | "marker" | "erase") => void;
}) {
  const [note, setNote] = useState(start), [live, setLive] = useState<InkLine | null>(null);
  const erase = using.tool === "erase", marking = using.tool === "marker";
  const [arranging, setArranging] = useState(false), [chosen, setChosen] = useState(0);
  const drag = useRef<{ i: number; from: Pt; was: Pic; size: boolean } | null>(null);
  const pics = note.pics ?? [], sel = arranging ? pics[chosen] : undefined;
  const paper = useRef<SVGSVGElement>(null), now = useRef(note), line = useRef<InkLine | null>(null), hand = useRef<{ id: number; pen: boolean } | null>(null), stylus = useRef(false);
  const past = useRef<InkLine[][]>([]), rubbed = useRef(false);
  const ink = note.ink ?? [], at = pages.findIndex((p) => p.id === note.id), total = pages.length + (at < 0 ? 1 : 0), here = at < 0 ? pages.length : at;
  const show = (n: Note) => { now.current = n; past.current = []; setArranging(false); setNote(n); };
  // A blank page is kept only once something is on it.
  const put = (n: Note) => { now.current = n; setNote(n); save(n); };
  const turn = (to: number) => pages[to] && show(pages[to]);

  const [naming, setNaming] = useState(false);
  const scroller = useRef<HTMLDivElement>(null), [zoom, setZoom] = useState(1);
  usePinch(scroller, zoom, setZoom); // two fingers zoom the page, to write small
  // The same guard as on the book: a stylus never scrolls, and Safari must not take a short stroke for a tap and wait for a second one.
  useEffect(() => {
    const el = paper.current!, kinds = ["touchstart", "touchmove", "touchend"] as const;
    const hold = (e: TouchEvent) => {
      if (e.touches.length === 2 && hand.current && !hand.current.pen) { hand.current = null; line.current = null; setLive(null); } // a pinch, not writing
      if (e.cancelable && (hand.current || [...e.changedTouches].some((t) => (t as Touch & { touchType?: string }).touchType === "stylus"))) e.preventDefault();
    };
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
  useEffect(() => { if (incoming) { taken?.(); void addPicture(incoming); } }, [incoming]); // eslint-disable-line react-hooks/exhaustive-deps
  async function addPicture(file: File) {
    try {
      const src = await shrinkImage(file, 1000, 0.75), img = new Image();
      await new Promise<void>((ok, no) => { img.onload = () => ok(); img.onerror = () => no(new Error("Not a picture")); img.src = src; });
      let w = 0.6, h = (w * img.height) / img.width / K;
      if (h > 0.5) { w *= 0.5 / h; h = 0.5; }
      const all = now.current.pics ?? [], top = Math.min(0.1 + all.length * 0.05, 1 - h); // each new one a little lower, so none hides the last
      put({ ...now.current, pics: [...all, { src, x: (1 - w) / 2, y: top, w, h }] });
      setChosen(all.length); setArranging(true);
    } catch { alert(tr("That file is not a picture the browser can open.")); }
  }
  /** Moves or resizes (from its bottom corner) the picture being dragged. */
  function place([x, y]: Pt) {
    const d = drag.current; if (!d) return;
    const { was } = d, dx = x - d.from[0], dy = y - d.from[1];
    const k = d.size ? Math.max(0.1 / was.w, Math.min((1 - was.x) / was.w, (1 - was.y) / was.h, (was.w + dx) / was.w)) : 1;
    const next = d.size ? { ...was, w: was.w * k, h: was.h * k } : { ...was, x: Math.max(0, Math.min(1 - was.w, was.x + dx)), y: Math.max(0, Math.min(1 - was.h, was.y + dy)) };
    now.current = { ...now.current, pics: now.current.pics!.map((p, i) => i === d.i ? next : p) }; setNote(now.current);
  }
  function down(e: React.PointerEvent) {
    if (arranging) {
      const q = spot(e), all = now.current.pics ?? [], corner = (p: Pic) => Math.hypot(q[0] - p.x - p.w, (q[1] - p.y - p.h) * K) < 0.07;
      const i = sel && corner(sel) ? chosen : all.reduce((found, p, at) => (q[0] >= p.x && q[0] <= p.x + p.w && q[1] >= p.y && q[1] <= p.y + p.h ? at : found), -1);
      if (i < 0 || drag.current) return;
      setChosen(i); drag.current = { i, from: q, was: all[i], size: corner(all[i]) };
      paper.current!.setPointerCapture(e.pointerId);
      return;
    }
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
    if (drag.current) { place(spot(e)); return; }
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
  const drop = () => { if (drag.current) { drag.current = null; save(now.current); } };
  const up = (e: React.PointerEvent) => { drop(); if (hand.current?.id === e.pointerId) finish(); };
  const cancel = (e: React.PointerEvent) => { drop(); if (hand.current?.id !== e.pointerId) return; if (!hand.current.pen) line.current = null; finish(); }; // a cancelled touch was a palm
  const written = useMemo(() => <NotePaper ink={ink} pics={note.pics} draw={draw} id={note.id} />, [note.ink, note.pics, note.id]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <aside className="notebook" aria-label={tr("Study notebook")} onDragOver={e => e.preventDefault()}
      onDrop={e => { const f = [...e.dataTransfer.files].find(f => f.type.startsWith("image/")); e.preventDefault(); if (f) void addPicture(f); }}>
      <h3 className="nb-of">{trf("Notebook of page {n}", { n: note.page })}</h3>
      <div className="nb-top">
        <button aria-label={tr("Previous page")} title={tr("Previous page")} disabled={here < 1} onClick={() => turn(here - 1)}><ChevronLeft /></button>
        <b>{here + 1} / {total}</b>
        <button aria-label={tr("Next page")} title={tr("Next page")} disabled={here >= pages.length - 1} onClick={() => turn(here + 1)}><ChevronRight /></button>
        <button aria-label={tr("New notebook page")} title={tr("New notebook page")} disabled={at < 0} onClick={() => show(fresh())}><Plus /></button>
        <span className="reader-spacer" />
        <button aria-label={tr("Zoom out")} title={tr("Zoom out")} disabled={zoom <= 1} onClick={() => setZoom(Math.max(1, zoom - 0.5))}><ZoomOut /></button>
        <b>{Math.round(zoom * 100)}%</b>
        <button aria-label={tr("Zoom in")} title={tr("Zoom in")} disabled={zoom >= 4} onClick={() => setZoom(Math.min(4, zoom + 0.5))}><ZoomIn /></button>
        {at >= 0 && <Twice key={note.id} aria-label={tr("Delete this page")} title={tr("Delete this page")} onSure={() => { remove(note.id); const next = pages[at + 1] ?? pages[at - 1]; show(next ?? fresh()); }}><Trash2 /></Twice>}
        <button aria-label={tr("Close")} title={tr("Close")} onClick={close}><X /></button>
      </div>
      <div className="nb-tools">
        {/* a press takes the tool, a second one opens its settings: the same as the top bar */}
        {([["pen", "Pen", PenLine], ["marker", "Highlighter", Highlighter], ["erase", "Eraser", Eraser]] as const).map(([t, l, Icon]) =>
          <button key={t} aria-label={tr(l)} title={tr(l)} aria-pressed={!arranging && (t === "pen" ? !erase && !marking : using.tool === t)} onClick={() => { setArranging(false); take(t); }}><Icon /> <small>{tr(l)}</small></button>)}
        <button aria-label={tr("Undo")} title={tr("Undo")} disabled={!past.current.length} onClick={() => { const was = past.current.pop(); if (was) put({ ...now.current, ink: was }); }}><Undo2 /></button>
        <label className="nb-pic" title={tr("Add a picture to the page")}><ImagePlus /> <small>{tr("Picture")}</small><input type="file" accept="image/*" hidden aria-label={tr("Add a picture to the page")} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void addPicture(f); }} /></label>
        {pics.length > 0 && <button aria-pressed={arranging} onClick={() => setArranging(!arranging)}><Move /> <small>{tr("Move pictures")}</small></button>}
        <button className="nb-name" aria-expanded={naming} onClick={() => setNaming(true)}><small dir="auto">{note.body || tr("Page title")}</small></button>
        {sel && <Twice key={note.id + chosen} aria-label={tr("Delete picture")} title={tr("Delete picture")} onSure={() => { put({ ...now.current, pics: pics.filter((_, i) => i !== chosen) }); setChosen(0); setArranging(pics.length > 1); }}><Trash2 /></Twice>}
      </div>
      {/* closed until asked for: an open box beside the paper takes the Pencil's writing as typing (iPad Scribble) */}
      {naming && <input className="nb-title" autoFocus onBlur={() => setNaming(false)} onKeyDown={e => e.key === "Enter" && e.currentTarget.blur()} dir="auto" maxLength={120} aria-label={tr("Page title")} placeholder={tr("Page title")} value={note.body} onChange={(e) => put({ ...now.current, body: e.target.value })} />}
      <div className="nb-scroll" ref={scroller} style={{ "--z": zoom } as React.CSSProperties}>
        <svg ref={paper} className={"nb-paper" + (erase ? " erase" : "") + (pen.finger || arranging ? " finger" : "")} viewBox={`0 0 ${W} ${H}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel}>
          {written}
          {live && live.points.length > 1 && lineEl(draw, "nb-live", live)}
          {sel && <><rect x={sel.x * W} y={sel.y * H} width={sel.w * W} height={sel.h * H} fill="none" stroke="#4f7bff" strokeWidth={4} strokeDasharray="14 8" /><circle cx={(sel.x + sel.w) * W} cy={(sel.y + sel.h) * H} r={28} fill="#4f7bff" stroke="#fff" strokeWidth={6} /></>}
        </svg>
      </div>
    </aside>
  );
}
