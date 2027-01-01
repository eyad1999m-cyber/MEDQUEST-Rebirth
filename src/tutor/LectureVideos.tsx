// Lecture videos kept on this student's account (bucket "lectures", migration 0054), played above the open book.
import { useEffect, useRef, useState } from "react";
import { ArrowLeftRight, ChevronDown, Columns2, GripHorizontal, Headphones, PictureInPicture2, Rows2, Square, X, ZoomIn } from "lucide-react";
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

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const long = (s: number) => { const m = Math.round(s / 60); return m < 60 ? `${m} ${i18n("min")}` : `${Math.floor(m / 60)} ${i18n("h")} ${m % 60} ${i18n("min")}`; };
const lenKey = (n: string) => `medquest.lecture.len.${n}`;

/** Each lecture's length in seconds, read once from the file's header and remembered on the device. */
function useLengths(names: string[]) {
  const [lengths, setLengths] = useState<Record<string, number>>(() => Object.fromEntries(names.map((n) => [n, Number(localStorage.getItem(lenKey(n))) || 0])));
  useEffect(() => {
    let off = false;
    void (async () => {
      const user = (await supabase!.auth.getSession()).data.session?.user.id;
      for (const n of names) {
        if (off || Number(localStorage.getItem(lenKey(n)))) continue;
        const got = await supabase!.storage.from("lectures").createSignedUrl(`${user}/${n}`, 600);
        if (!got.data) continue;
        const probe = document.createElement("video");
        const seconds = await new Promise<number>((done) => {
          probe.preload = "metadata"; probe.onloadedmetadata = () => done(probe.duration); probe.onerror = () => done(0);
          setTimeout(() => done(0), 15000); probe.src = got.data.signedUrl;
        });
        probe.removeAttribute("src"); probe.load(); // stop downloading
        if (off || !Number.isFinite(seconds) || !seconds) continue;
        try { localStorage.setItem(lenKey(n), String(seconds)); } catch {}
        setLengths((all) => ({ ...all, [n]: seconds }));
      }
    })().catch(() => {});
    return () => { off = true; };
  }, [names]);
  return lengths;
}

export type Layout = "float" | "side" | "top" | "only" | "audio";
const atKey = "medquest.lecture.window", widths = [36, 48, 64]; // the floating window, percent of the reader
const layoutKey = "medquest.lecture.layout", layouts = [["float", "Floating video", PictureInPicture2], ["side", "Video beside the book", Columns2], ["top", "Video above the book", Rows2], ["only", "Video alone", Square], ["audio", "Audio only", Headphones]] as const;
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
  const [picking, setPicking] = useState(false);
  const [left, setLeft] = useState(() => localStorage.getItem("medquest.lecture.left") === "1");
  const lengths = useLengths(names);
  const total = names.reduce((sum, n) => sum + (lengths[n] || 0), 0), known = names.every((n) => lengths[n]);
  const parts = (n: string) => /^(L\d+)\s+(.*?)\.mp4$/.exec(n) ?? ["", "", n.replace(/\.mp4$/, "")];
  const play = {
    src: url || undefined, controls: true, preload: "metadata", onError: () => url && setFailed(true),
    onLoadedMetadata: (e: React.SyntheticEvent<HTMLMediaElement>) => { e.currentTarget.currentTime = Number(localStorage.getItem(at)) || 0; },
    onTimeUpdate: (e: React.SyntheticEvent<HTMLMediaElement>) => { try { localStorage.setItem(at, String(e.currentTarget.ended ? 0 : Math.floor(e.currentTarget.currentTime))); } catch {} },
  };
  return (
    <div ref={shell} className="lecture-dock" data-size={size} data-layout={layout} data-left={left || undefined} style={place}>
      <div>
        {layout === "float" && <span className="lecture-grip" title={i18n("Drag to move")} onPointerDown={grab} onPointerMove={drag} onPointerUp={drop} onPointerCancel={drop}><GripHorizontal /></span>}
        <button className="lecture-now" aria-expanded={picking} onClick={() => setPicking(!picking)}>
          {parts(name)[1] && <b>{parts(name)[1]}</b>}
          <span>{parts(name)[2]}</span>
          {!!lengths[name] && <small>{clock(lengths[name])}</small>}
          <ChevronDown />
        </button>
        {layout !== "only" && layout !== "audio" && <button title={i18n("Video size")} onClick={() => { const next = (size + 1) % SIZES; resize(next); try { localStorage.setItem(sizeKey, String(next)); } catch {} }}><ZoomIn /></button>}
        {layouts.map(([l, label, Icon]) => <button key={l} title={i18n(label)} aria-pressed={layout === l} onClick={() => { arrange(l); try { localStorage.setItem(layoutKey, l); } catch {} }}><Icon /></button>)}
        {layout === "side" && <button title={i18n("Swap sides")} onClick={() => { setLeft(!left); try { localStorage.setItem("medquest.lecture.left", left ? "" : "1"); } catch {} }}><ArrowLeftRight /></button>}
        <button title={i18n("Close")} onClick={close}><X /></button>
      </div>
      {picking && (
        <div className="lecture-list">
          <p><b>{names.length} {i18n("lectures")}</b>{known && <span>{i18n("Total")} {long(total)}</span>}</p>
          {names.map((n) => {
            const [, code, title] = parts(n), seen = lengths[n] ? Math.min(1, (Number(localStorage.getItem(`medquest.lecture.at.${n}`)) || 0) / lengths[n]) : 0;
            return (
              <button key={n} aria-current={n === name} onClick={() => { setName(n); setPicking(false); try { localStorage.setItem("medquest.lecture.last", n); } catch {} }}>
                <b>{code || "▶"}</b>
                <span>{title}<i style={{ width: `${seen * 100}%` }} /></span>
                <small>{lengths[n] ? clock(lengths[n]) : "…"}</small>
              </button>
            );
          })}
        </div>
      )}
      {failed ? <p role="alert">{i18n("The video could not be opened. Check the internet.")}</p> :
        layout === "audio" ? <audio key={url} {...play} hidden={picking} /> : <video key={url} {...play} playsInline hidden={picking} />}
    </div>
  );
}
