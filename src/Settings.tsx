import { useState } from "react";
import { MessageCircle, Music, Volume2 } from "lucide-react";
import { FeedbackInbox, whatsapp } from "./feedback";
import { setVolumes, volumes } from "./sound";
import { play } from "./battle/sfx";

// Settings: game volume. Effects and background music apply to every game.
export function Settings() {
  const [v, set] = useState(volumes);
  const change = (part: "effects" | "music", value: number) => { const next = { ...v, [part]: value / 100 }; set(next); setVolumes(next); };
  return (
    <>
    <article className="settings-sound">
      <h3 className="row"><Volume2 /> Sound</h3>
      <label>
        <span className="row"><Volume2 /> Sound effects <b>{Math.round(v.effects * 100)}%</b></span>
        <input type="range" min={0} max={100} value={Math.round(v.effects * 100)} onChange={(e) => change("effects", +e.target.value)} onPointerUp={() => play("right")} onKeyUp={() => play("right")} />
      </label>
      <label>
        <span className="row"><Music /> Background music <b>{Math.round(v.music * 100)}%</b></span>
        <input type="range" min={0} max={100} value={Math.round(v.music * 100)} onChange={(e) => change("music", +e.target.value)} />
      </label>
      <p className="avatar-note">Applies to Desk Rush, Monster Battle, Bomb Defusal, Revenge Mode and My Hospital. Saved on this device.</p>
    </article>
    <article className="settings-sound">
      <h3 className="row"><MessageCircle /> Contact us</h3>
      <p className="avatar-note">Questions, ideas or a problem? Message us on WhatsApp.</p>
      <a className="action" href={whatsapp} target="_blank" rel="noopener noreferrer"><MessageCircle /> WhatsApp</a>
    </article>
    <FeedbackInbox />
    </>
  );
}
