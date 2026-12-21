import { useState } from "react";
import { MessageCircle, Music, Volume2 } from "lucide-react";
import { FeedbackInbox, whatsapp } from "./feedback";
import { setVolumes, volumes } from "./sound";
import { play } from "./battle/sfx";
import { applyLang, t, tr, useLang } from "./i18n";

// Settings: game volume. Effects and background music apply to every game.
export function Settings() {
  const [v, set] = useState(volumes), lang = useLang();
  const change = (part: "effects" | "music", value: number) => { const next = { ...v, [part]: value / 100 }; set(next); setVolumes(next); };
  return (
    <>
    <article className="settings-sound">
      <h3 className="row">{t("Language")}</h3>
      <div className="row" role="radiogroup" aria-label={t("Language")}>
        {([["en", "English"], ["ar", "العربية"]] as const).map(([l, name]) => (
          <button key={l} role="radio" aria-checked={lang === l} className={lang === l ? "action" : ""} onClick={() => applyLang(l)}>{name}</button>
        ))}
      </div>
    </article>
    <article className="settings-sound">
      <h3 className="row"><Volume2 /> {t("Sound")}</h3>
      <label>
        <span className="row"><Volume2 /> {t("Sound effects")} <b>{Math.round(v.effects * 100)}%</b></span>
        <input type="range" min={0} max={100} value={Math.round(v.effects * 100)} onChange={(e) => change("effects", +e.target.value)} onPointerUp={() => play("right")} onKeyUp={() => play("right")} />
      </label>
      <label>
        <span className="row"><Music /> {t("Background music")} <b>{Math.round(v.music * 100)}%</b></span>
        <input type="range" min={0} max={100} value={Math.round(v.music * 100)} onChange={(e) => change("music", +e.target.value)} />
      </label>
      <p className="avatar-note">{t("Applies to Desk Rush, Monster Battle, Bomb Defusal, Revenge Mode and My Hospital. Saved on this device.")}</p>
    </article>
    <article className="settings-sound">
      <h3 className="row"><MessageCircle /> {t("Contact us")}</h3>
      <p className="avatar-note">{t("Questions, ideas or a problem? Message us on WhatsApp.")}</p>
      <a className="action" href={whatsapp} target="_blank" rel="noopener noreferrer"><MessageCircle /> {tr("WhatsApp")}</a>
    </article>
    <FeedbackInbox />
    </>
  );
}
