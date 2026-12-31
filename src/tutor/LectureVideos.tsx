// Lecture videos kept on this student's account (bucket "lectures", migration 0054), played above the open book.
import { useEffect, useState } from "react";
import { Columns2, Rows2, Square, X, ZoomIn } from "lucide-react";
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

export type Layout = "side" | "top" | "only";
const layoutKey = "medquest.lecture.layout", layouts = [["side", "Video beside the book", Columns2], ["top", "Video above the book", Rows2], ["only", "Video alone", Square]] as const;
export const readLectureLayout = (): Layout => layouts.find(([l]) => l === localStorage.getItem(layoutKey))?.[0] ?? (matchMedia("(orientation: landscape) and (min-width: 700px)").matches ? "side" : "top");

export function LectureDock({ names, close, size, resize, layout, arrange }: { names: string[]; close: () => void; size: number; resize: (size: number) => void; layout: Layout; arrange: (layout: Layout) => void }) {
  const [name, setName] = useState(() => { const last = localStorage.getItem("medquest.lecture.last"); return last && names.includes(last) ? last : names[0]; });
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState(false);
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
    <div className="lecture-dock" data-size={size} data-layout={layout}>
      <div>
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
