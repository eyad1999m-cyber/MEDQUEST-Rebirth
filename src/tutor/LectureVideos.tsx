// Lecture videos kept on this student's account (bucket "lectures", migration 0054), played above the open book.
import { useEffect, useRef, useState } from "react";
import { Columns2, GripHorizontal, PictureInPicture2, Rows2, Square, X, ZoomIn } from "lucide-react";
import { supabase } from "../cloud/client";
import { t as i18n } from "../i18n";

/** The account's videos; empty when signed out, offline, or it has none. */
export function useLectureVideos(active: boolean) {
  const [names, setNames] = useState<string[]>([]);
  useEffect(() => {
    if (!active || !supabase) return;
    let off = false;
    void (async () => {
      const user = (await supabase!.auth.getSession()).data.session?.user.id;
      const got = user ? await supabase!.storage.from("lectures").list(user, { sortBy: { column: "name", order: "asc" } }) : null;
      if (!off) setNames((got?.data ?? []).filter((f) => f.name.endsWith(".mp4")).map((f) => f.name));
    })().catch(() => {});
    return () => { off = true; };
  }, [active]);
  return names;
}

const SIZES = 3, sizeKey = "medquest.lecture.size";
export const readLectureSize = () => Number(localStorage.getItem(sizeKey)) % SIZES || 0;

export type Layout = "float" | "side" | "top" | "only";
const atKey = "medquest.lecture.window", widths = [36, 48, 64]; // the floating window, percent of the reader
const layoutKey = "medquest.lecture.layout", layouts = [["float", "Floating video", PictureInPicture2], ["side", "Video beside the book", Columns2], ["top", "Video above the book", Rows2], ["only", "Video alone", Square]] as const;
export const readLectureLayout = (): Layout => layouts.find(([l]) => l === localStorage.getItem(layoutKey))?.[0] ?? "float";

export function LectureDock({ names, close, size, resize, layout, arrange }: { names: string[]; close: () => void; size: number; resize: (size: number) => void; layout: Layout; arrange: (layout: Layout) => void }) {
  const [name, setName] = useState(() => { const last = localStorage.getItem("medquest.lecture.last"); return last && names.includes(last) ? last : names[0]; });
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState(false);
  const [spot, setSpot] = useState<{ x: number; y: number } | null>(() => { try { return JSON.parse(localStorage.getItem(atKey) ?? "null"); } catch { return null; } });
  const held = useRef<{ x: number; y: number } | null>(null);
  const grab = (e: React.PointerEvent<HTMLElement>) => {
    const dock = e.currentTarget.closest<HTMLElement>(".lecture-dock")!;
    held.current = { x: e.clientX - dock.offsetLeft, y: e.clientY - dock.offsetTop };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const drag = (e: React.PointerEvent<HTMLElement>) => {
    if (!held.current) return;
    const dock = e.currentTarget.closest<HTMLElement>(".lecture-dock")!, room = dock.parentElement!;
    const within = (v: number, max: number) => Math.round(Math.max(0, Math.min(v, max)));
    setSpot({ x: within(e.clientX - held.current.x, room.clientWidth - dock.offsetWidth), y: within(e.clientY - held.current.y, room.clientHeight - dock.offsetHeight) });
  };
  const drop = () => { held.current = null; try { if (spot) localStorage.setItem(atKey, JSON.stringify(spot)); } catch {} };
  // The window stays on the screen when it grows, its video loads or the iPad turns.
  const shell = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const dock = shell.current;
    if (!dock || layout !== "float") return;
    const watch = new ResizeObserver(() => setSpot((at) => {
      if (!at) return at;
      const room = dock.parentElement!, x = Math.max(0, Math.min(at.x, room.clientWidth - dock.offsetWidth)), y = Math.max(0, Math.min(at.y, room.clientHeight - dock.offsetHeight));
      return x === at.x && y === at.y ? at : { x, y };
    }));
    watch.observe(dock); watch.observe(dock.parentElement!);
    return () => watch.disconnect();
  }, [layout]);
  const place = layout !== "float" ? undefined : { width: `${widths[size]}%`, ...(spot && { left: spot.x, top: spot.y, right: "auto" }) };
  useEffect(() => {
    let off = false;
    setUrl(""); setFailed(false);
    void (async () => {
      const user = (await supabase!.auth.getSession()).data.session?.user.id;
      const got = await supabase!.storage.from("lectures").createSignedUrl(`${user}/${name}`, 6 * 3600);
      if (off) return;
      if (got.data) setUrl(got.data.signedUrl); else setFailed(true);
    })().catch(() => setFailed(true));
    return () => { off = true; };
  }, [name]);
  const at = `medquest.lecture.at.${name}`;
  return (
    <div ref={shell} className="lecture-dock" data-size={size} data-layout={layout} style={place}>
      <div>
        {layout === "float" && <span className="lecture-grip" title={i18n("Drag to move")} onPointerDown={grab} onPointerMove={drag} onPointerUp={drop} onPointerCancel={drop}><GripHorizontal /></span>}
        <select aria-label={i18n("Lecture")} value={name} onChange={(e) => { setName(e.target.value); try { localStorage.setItem("medquest.lecture.last", e.target.value); } catch {} }}>
          {names.map((n) => <option key={n} value={n}>{n.replace(/\.mp4$/, "")}</option>)}
        </select>
        {layout !== "only" && <button title={i18n("Video size")} onClick={() => { const next = (size + 1) % SIZES; resize(next); try { localStorage.setItem(sizeKey, String(next)); } catch {} }}><ZoomIn /></button>}
        {layouts.map(([l, label, Icon]) => <button key={l} title={i18n(label)} aria-pressed={layout === l} onClick={() => { arrange(l); try { localStorage.setItem(layoutKey, l); } catch {} }}><Icon /></button>)}
        <button title={i18n("Close")} onClick={close}><X /></button>
      </div>
      {failed ? <p role="alert">{i18n("The video could not be opened. Check the internet.")}</p> :
        <video key={url} src={url || undefined} controls playsInline preload="metadata" onError={() => url && setFailed(true)}
          onLoadedMetadata={(e) => { e.currentTarget.currentTime = Number(localStorage.getItem(at)) || 0; }}
          onTimeUpdate={(e) => { try { localStorage.setItem(at, String(e.currentTarget.ended ? 0 : Math.floor(e.currentTarget.currentTime))); } catch {} }} />}
    </div>
  );
}
