import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Volume2 } from "lucide-react";
import "./focussound.css";
import { playEnd, readSound, soundChanged, startAlpha, writeSound, youtubeId } from "./roomSound";
import { tr } from "../i18n";

// Focus sound for the whole app (header speaker button): alpha waves and a YouTube sound that keep playing on every page,
// with volume and on/off controlled by the student. The study room's end-of-round sounds read the same settings.
const PLAYER = "https://www.youtube-nocookie.com"; // also the only origin our player messages may reach
export const openSoundEvent = "medquest:sound-open";
export function FocusSound() {
  const [open, setOpen] = useState(false), [sound, setSound] = useState(readSound), box = useRef<HTMLDivElement>(null), player = useRef<HTMLIFrameElement>(null);
  const change = (next: Partial<typeof sound>) => { const v = { ...sound, ...next }; setSound(v); writeSound(v); };
  const videoId = youtubeId(sound.link);
  const setVideoVolume = () => player.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func: "setVolume", args: [Math.round(sound.vol * 100)] }), PLAYER);
  useEffect(() => { if (sound.alpha) return startAlpha(sound.vol); }, [sound.alpha, sound.vol]);
  useEffect(setVideoVolume, [sound.vol]);
  useEffect(() => {
    const show = () => setOpen(true), away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const reread = () => setSound(readSound());
    addEventListener(soundChanged, reread); addEventListener(openSoundEvent, show); addEventListener("pointerdown", away);
    return () => { removeEventListener(soundChanged, reread); removeEventListener(openSoundEvent, show); removeEventListener("pointerdown", away); };
  }, []);
  return (
    <div className="snd-menu" ref={box}>
      <button className={"bell" + (sound.alpha ? " on" : "")} title={tr("Focus sound")} aria-expanded={open} onClick={() => setOpen(!open)}><Volume2 /></button>
      {/* Closed, it moves off screen instead of unmounting, so the video keeps playing. */}
      <div className={"snd-pop" + (open ? " open" : "")}>
        <div className="snd">
          <h3>{tr("Focus sound")}</h3>
          <label className="snd-vol"><span>{tr("Volume")} <b>{Math.round(sound.vol * 100)}%</b></span>
            <input type="range" min="0" max="1" step="0.05" value={sound.vol} style={{ "--fill": `${sound.vol * 100}%` } as CSSProperties} onChange={(e) => change({ vol: +e.target.value })} />
          </label>
          <label className="snd-row"><span>{tr("Alpha waves")}<small>{tr("10 Hz beat · use headphones")}</small></span>
            <input type="checkbox" role="switch" checked={sound.alpha} onChange={(e) => change({ alpha: e.target.checked })} /></label>
          <label className="snd-row"><span>{tr("Round-end sounds")}<small>{tr("Study room timers ring their own sound")}</small></span>
            <input type="checkbox" role="switch" checked={sound.alerts} onChange={(e) => change({ alerts: e.target.checked })} /></label>
          <label className="snd-row"><span>{tr("Leave-page alarm")}<small>{tr("For studying inside MEDQUEST: rings when you leave the app, and cancels the session after 2 minutes. Leave it off to watch a lecture elsewhere")}</small></span>
            <input type="checkbox" role="switch" checked={sound.leaveAlarm} onChange={(e) => change({ leaveAlarm: e.target.checked })} /></label>
          <label className="snd-link"><span>{tr("YouTube link")}</span>
            <input value={sound.link} placeholder="https://www.youtube.com/watch?v=…" onChange={(e) => change({ link: e.target.value })} />
          </label>
          {videoId && <iframe ref={player} onLoad={() => { player.current?.contentWindow?.postMessage('{"event":"listening"}', PLAYER); setTimeout(setVideoVolume, 800); }} className="room-video" title={tr("Focus sound")} src={`${PLAYER}/embed/${videoId}?loop=1&playlist=${videoId}&enablejsapi=1`} allow="autoplay; encrypted-media" />}
          {sound.link.trim() && !videoId && <small className="snd-hint">That does not look like a YouTube link.</small>}
          <button type="button" className="snd-test" onClick={() => playEnd(null, false)}>{tr("Test end sound")}</button>
          <small className="snd-hint">{tr("Press Play on the video to start it. It keeps playing while you move between pages.")}</small>
        </div>
      </div>
    </div>
  );
}
