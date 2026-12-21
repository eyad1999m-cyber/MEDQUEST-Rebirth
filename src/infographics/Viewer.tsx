import { useEffect, useRef, useState } from "react";
import { BookOpen, EyeOff, Maximize, Minimize, Pencil, X, ZoomIn, ZoomOut } from "lucide-react";
import type { Saved } from "./store";

const ZOOMS = [1, 1.5, 2, 3, 4];

/** A saved infographic on a page of its own: fits the screen, zooms to read, and its covers can be peeked behind. */
export default function Viewer({ item, close, edit, openBook }: { item: Saved; close: () => void; edit: () => void; openBook?: () => void }) {
  const [url, setUrl] = useState(""),
    [zoom, setZoom] = useState(0),
    [ratio, setRatio] = useState(4 / 3),
    [peek, setPeek] = useState<number[]>([]), // covers currently lifted
    [full, setFull] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => { const u = URL.createObjectURL(item.image); setUrl(u); return () => URL.revokeObjectURL(u); }, [item.image]);
  useEffect(() => { setPeek([]); setZoom(0); }, [item.id]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.fullscreenElement) close(); };
    const change = () => setFull(!!document.fullscreenElement);
    window.addEventListener("keydown", key);
    document.addEventListener("fullscreenchange", change);
    return () => { window.removeEventListener("keydown", key); document.removeEventListener("fullscreenchange", change); };
  }, [close]);
  const covers = item.covers ?? [];

  return (
    <div ref={root} className="ig-viewer" role="dialog" aria-modal="true" aria-label={item.title}>
      <div className="ig-vbar">
        <b title={item.title}>{item.title}</b>
        <span className="ig-zoom" role="group" aria-label="Zoom">
          <button aria-label="Zoom out" disabled={zoom === 0} onClick={() => setZoom(zoom - 1)}><ZoomOut /></button>
          <b>{Math.round(ZOOMS[zoom] * 100)}%</b>
          <button aria-label="Zoom in" disabled={zoom === ZOOMS.length - 1} onClick={() => setZoom(zoom + 1)}><ZoomIn /></button>
        </span>
        {!!covers.length && <button onClick={() => setPeek(peek.length ? [] : covers.map((_, i) => i))}><EyeOff /> {peek.length ? "Cover all" : "Show all"}</button>}
        <button onClick={() => (document.fullscreenElement ? document.exitFullscreen() : root.current?.requestFullscreen())}>{full ? <Minimize /> : <Maximize />} {full ? "Exit full screen" : "Full screen"}</button>
        {openBook && <button onClick={openBook}><BookOpen /> Open book p. {item.link?.page}</button>}
        <button onClick={edit}><Pencil /> Edit</button>
        <button className="ig-vclose" aria-label="Close" onClick={close}><X /></button>
      </div>
      <div className="ig-vscroll" style={{ "--r": ratio, "--z": ZOOMS[zoom] } as React.CSSProperties}>
        <div className="ig-vpage">
          {url && <img src={url} alt={item.title} draggable={false} onLoad={e => setRatio(e.currentTarget.naturalHeight / e.currentTarget.naturalWidth)} />}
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
