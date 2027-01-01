import { useEffect, useState } from "react";
import { CalendarDays, ChartNoAxesColumn, Layers, Swords, Timer, UserPlus, X, type LucideIcon } from "lucide-react";
import { tr } from "../i18n";
import { playNotice, type NoticeSound } from "./sounds";

export type Toast = { kind: NoticeSound; title: string; body: string; href?: string; before?: () => void; silent?: boolean };
const TOAST = "medquest:toast";
/** Shows a message at the bottom of the screen with the sound of its kind. */
export const toast = (detail: Toast) => { if (!detail.silent) playNotice(detail.kind); window.dispatchEvent(new CustomEvent(TOAST, { detail })); };
const icons: Record<NoticeSound, LucideIcon> = { cards: Layers, friend: UserPlus, race: Swords, plan: CalendarDays, missed: CalendarDays, rank: ChartNoAxesColumn, timer: Timer, break: Timer };

export function Toasts({ onShow }: { onShow: (t: Toast) => void }) {
  const [queue, setQueue] = useState<Toast[]>([]), now = queue[0], next = () => setQueue((q) => q.slice(1));
  useEffect(() => {
    const add = (e: Event) => { const t = (e as CustomEvent<Toast>).detail; onShow(t); setQueue((q) => [...q, t].slice(0, 4)); };
    window.addEventListener(TOAST, add);
    return () => window.removeEventListener(TOAST, add);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!now) return;
    const id = setTimeout(next, 9000);
    return () => clearTimeout(id);
  }, [now]);
  const Icon = now && icons[now.kind];
  return (
    <div className="toast-area" role="status">
      {now && Icon && (
        <div key={now.title + now.body} className={`notice toast ${now.kind === "friend" ? "request" : now.kind}`} /* .friend is a card on the Friends page */>
          <a className="toast-link" href={now.href} onClick={() => { now.before?.(); next(); }}>
            <span className="notice-icon"><Icon /></span>
            <span className="notice-text"><b>{now.title}</b><small>{now.body}</small></span>
          </a>
          <button aria-label={tr("Close")} onClick={next}><X /></button>
        </div>
      )}
    </div>
  );
}
