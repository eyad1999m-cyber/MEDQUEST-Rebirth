import { useState } from "react";
import { MessageCircle, Moon, Music, Palette, Sun, Volume2 } from "lucide-react";
import { applyTheme, getMuted, getTheme, type Theme } from "./theme";
import { FeedbackInbox, whatsapp } from "./feedback";
import { setVolumes, volumes } from "./sound";
import { play } from "./battle/sfx";
import { applyLang, t, useLang, tr } from "./i18n";

// Settings: game volume. Effects and background music apply to every game.
const themes: [Theme, string, typeof Sun][] = [["default", "Default", Palette], ["dark", "Dark", Moon], ["light", "Light", Sun]];
function Appearance() {
  const [theme, setTheme] = useState(getTheme);
  const [muted, setMuted] = useState(getMuted);
  const pick = (t: Theme, m = muted) => { setTheme(t); setMuted(m); applyTheme(t, m); };
  return (
    <article className="settings-sound">
      <h3 className="row"><Palette /> {tr("Appearance")}</h3>
      <div className="theme-pick" role="radiogroup" aria-label={tr("Theme")}>
        {themes.map(([t, name, Icon]) => <button key={t} role="radio" aria-checked={theme === t} className={theme === t ? "on" : ""} onClick={() => pick(t)}><Icon /> {name}</button>)}
      </div>
      <label className="row theme-muted"><input type="checkbox" checked={muted} onChange={(e) => pick(theme, e.target.checked)} /> {tr("Muted colors (calmer accents)")}</label>
      <p className="avatar-note">{tr("Saved on this device.")}</p>
    </article>
  );
}

export function Settings() {
  const [v, set] = useState(volumes), lang = useLang();
  const change = (part: "effects" | "music", value: number) => { const next = { ...v, [part]: value / 100 }; set(next); setVolumes(next); };
  return (
    <>
    <Appearance />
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
    <article className="settings-sound">
      <h3 className="row">{t("Legal and your data")}</h3>
      <p className="legal-links" style={{ border: 0, margin: 0, padding: 0 }}>
        <a href="#privacy-policy">{t("Privacy Policy")}</a><a href="#terms">{t("Terms of Service")}</a><a href="#delete-my-data">{t("Delete my data")}</a>
      </p>
    </article>
    <FeedbackInbox />
    </>
  );
}
