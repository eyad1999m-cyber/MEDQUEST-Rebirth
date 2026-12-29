import { useEffect, useRef, useState } from "react";
import { BookOpen, ChevronLeft, ChevronRight, Download, EyeOff, Hand, Maximize, Minimize, Pencil, X, ZoomIn, ZoomOut } from "lucide-react";
import { pan, usePinch } from "./pan";
import type { Saved } from "./store";
import { tr } from "../i18n";

const ZOOMS = [1, 1.5, 2, 3, 4];

/** A saved infographic on a page of its own: fits the screen, zooms to read, and its covers can be peeked behind. */
export default function Viewer({ item, list, show, close, edit, openBook }: { item: Saved; list: Saved[]; show: (x: Saved) => void; close: () => void; edit: () => void; openBook?: () => void }) {
  const [url, setUrl] = useState(""),
    [zoom, setZoom] = useState(1),
    [ratio, setRatio] = useState(4 / 3),
    [peek, setPeek] = useState<number[]>([]), // covers currently lifted
    [full, setFull] = useState(false),
    [hand, setHand] = useState(false); // drag the page around (covers do not react meanwhile)
  const root = useRef<HTMLDivElement>(null), scroller = useRef<HTMLDivElement>(null);
  const middle = () => { const el = scroller.current; if (el) el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2; };
  useEffect(middle, [full]);
  const stepZoom = (by: 1 | -1) => { setZoom((by > 0 ? ZOOMS.find(z => z > zoom + 0.01) : [...ZOOMS].reverse().find(z => z < zoom - 0.01)) ?? zoom); requestAnimationFrame(middle); };
  usePinch(scroller, zoom, setZoom);
  useEffect(() => { const u = URL.createObjectURL(item.image); setUrl(u); return () => URL.revokeObjectURL(u); }, [item.image]);
  useEffect(() => { setPeek([]); setZoom(1); }, [item.id]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.fullscreenElement) close(); };
    const change = () => setFull(!!document.fullscreenElement);
    window.addEventListener("keydown", key);
    document.addEventListener("fullscreenchange", change);
    return () => { window.removeEventListener("keydown", key); document.removeEventListener("fullscreenchange", change); };
  }, [close]);
  const covers = item.covers ?? [];
  // One after another, sideways: arrows, or a swipe while the page fits the screen.
  const at = list.findIndex(x => x.id === item.id), rtl = document.documentElement.dir === "rtl", from = useRef<[number, number] | null>(null);
  const step = (by: number) => { const x = list[at + by]; if (x) show(x); };
  const swipe = {
    onTouchStart: (e: React.TouchEvent) => { from.current = zoom <= 1 && !hand && e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; },
    onTouchEnd: (e: React.TouchEvent) => {
      const f = from.current, t = e.changedTouches[0]; from.current = null;
      if (f && Math.abs(t.clientX - f[0]) > 60 && Math.abs(t.clientX - f[0]) > 1.5 * Math.abs(t.clientY - f[1])) step((t.clientX < f[0]) !== rtl ? 1 : -1);
    },
  };
  /** The picture as a file of the device: the share sheet on a tablet (Photos, Files), a download elsewhere. */
  function keep() {
    const name = item.title.replace(/[\\/:*?"<>|]+/g, " ") + "." + (item.image.type.split("/")[1]?.split("+")[0] || "png"), file = new File([item.image], name, { type: item.image.type });
    if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) return void navigator.share({ files: [file] }).catch(() => {});
    const a = document.createElement("a"); a.href = url; a.download = name; a.click();
  }

  return (
    <div ref={root} className="ig-viewer" role="dialog" aria-modal="true" aria-label={item.title}>
      <div className="ig-vbar">
        <b title={item.title}>{item.title}</b>
        {list.length > 1 && <span className="ig-zoom" dir="ltr">
          <button aria-label={tr("Previous")} disabled={at <= 0} onClick={() => step(-1)}><ChevronLeft /></button>
          <b>{at + 1} / {list.length}</b>
          <button aria-label={tr("Next")} disabled={at >= list.length - 1} onClick={() => step(1)}><ChevronRight /></button>
        </span>}
        <span className="ig-zoom" role="group" aria-label={tr("Zoom")}>
          <button aria-label={tr("Zoom out")} disabled={zoom <= 1} onClick={() => stepZoom(-1)}><ZoomOut /></button>
          <b>{Math.round(zoom * 100)}%</b>
          <button aria-label={tr("Zoom in")} disabled={zoom >= 4} onClick={() => stepZoom(1)}><ZoomIn /></button>
        </span>
        {!!covers.length && <button onClick={() => setPeek(peek.length ? [] : covers.map((_, i) => i))}><EyeOff /> {peek.length ? tr("Cover all") : tr("Show all")}</button>}
        <button aria-pressed={hand} onClick={() => setHand(!hand)}><Hand /> {tr("Move")}</button>
        <button onClick={() => (document.fullscreenElement ? document.exitFullscreen() : root.current?.requestFullscreen())}>{full ? <Minimize /> : <Maximize />} {full ? tr("Exit full screen") : tr("Full screen")}</button>
        {openBook && <button onClick={openBook}><BookOpen /> Open book p. {item.link?.page}</button>}
        <button onClick={keep}><Download /> {tr("Save to device")}</button>
        <button onClick={edit}><Pencil /> {tr("Edit")}</button>
        <button className="ig-vclose" aria-label={tr("Close")} onClick={close}><X /></button>
      </div>
      <div ref={scroller} {...swipe} className="ig-vscroll" style={{ "--r": ratio, "--z": zoom } as React.CSSProperties}>
        <div className="ig-vpage">
          {url && <img decoding="async" src={url} alt={item.title} draggable={false} onLoad={e => setRatio(e.currentTarget.naturalHeight / e.currentTarget.naturalWidth)} />}
          {hand && <div className="ig-hand" onPointerDown={pan(scroller.current)} />}
          {covers.map((c, i) => (
            <button key={i} className={"ig-vcover" + (peek.includes(i) ? " peek" : "")} aria-label={peek.includes(i) ? "Cover the answer again" : "Show what is covered"}
              style={{ left: c.x * 100 + "%", top: c.y * 100 + "%", width: c.w * 100 + "%", height: c.h * 100 + "%" }}
              onClick={() => setPeek(peek.includes(i) ? peek.filter(n => n !== i) : [...peek, i])} />
          ))}
        </div>
      </div>
    </div>
  );
}
