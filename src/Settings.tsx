import { useRef, useState } from "react";
import { Confetti } from "./Confetti";
import { CloudDownload, Heart, MessageCircle, Lock, Moon, Music, Palette, Sun, Volume2 } from "lucide-react";
import { applyTheme, getMuted, getTheme, type Theme } from "./theme";
import { whatsapp } from "./feedback";
import { setVolumes, volumes } from "./sound";
import { play } from "./battle/sfx";
import { offlineSupported, turnOff, turnOn, useOffline } from "./offline";
import { applyLang, t, useLang, tr } from "./i18n";
import { BackupCard } from "./backup/BackupCard";
import { SyncCard } from "./cloud/SyncCard";
import { PushCard } from "./notify/PushCard";
import { NoorSettingsCard } from "./noor/Noor";

const donate = "https://ipn.eg/S/mansi1000/instapay/3NLNDc";

// Settings: game volume. Effects and background music apply to every game.
const themes: [Theme, string, typeof Sun][] = [["default", "Default", Palette], ["dark", "Dark", Moon], ["light", "Light", Sun]];
// Dark and Light start locked: the first press unlocks, applies and celebrates. Someone already on one keeps it.
const unlockKey = "medquest.theme.unlocked";
const readUnlocked = (): Theme[] => { try { return JSON.parse(localStorage.getItem(unlockKey) || "[]"); } catch { return []; } };
function Appearance() {
  const [theme, setTheme] = useState(getTheme);
  const [muted, setMuted] = useState(getMuted);
  const [open, setOpen] = useState<Theme[]>(() => { const o = [...new Set([...readUnlocked(), theme])]; localStorage.setItem(unlockKey, JSON.stringify(o)); return o; });
  const [party, setParty] = useState(0), card = useRef<HTMLElement>(null);
  const pick = (t: Theme, m = muted) => { setTheme(t); setMuted(m); applyTheme(t, m); };
  const choose = (t: Theme) => {
    if (t !== "default" && !open.includes(t)) {
      const o = [...open, t]; setOpen(o); localStorage.setItem(unlockKey, JSON.stringify(o)); play("win"); setParty(Date.now()); setTimeout(() => setParty(0), 6000);
    }
    pick(t);
  };
  return (
    <article className="settings-sound set-theme" ref={card}>
      {party > 0 && <Confetti key={party} target={card} count={120} />}
      <h3 className="row"><Palette /> {tr("Appearance")}</h3>
      <div className="theme-pick" role="radiogroup" aria-label={tr("Theme")}>
        {themes.map(([t, name, Icon]) => {
          const locked = t !== "default" && !open.includes(t);
          return <button key={t} role="radio" aria-checked={theme === t} className={`theme-tile th-${t}${theme === t ? " on" : ""}${locked ? " locked" : ""}`} onClick={() => choose(t)}>
            <span className="theme-swatch"><i /><i /><i /></span>
            <span className="row">{locked ? <Lock /> : <Icon />} {tr(name)}</span>
            {locked && <small>{tr("Tap to unlock")}</small>}
          </button>;
        })}
      </div>
      <label className="row theme-muted"><input type="checkbox" checked={muted} onChange={(e) => pick(theme, e.target.checked)} /> {tr("Muted colors (calmer accents)")}</label>
      <p className="avatar-note">{tr("Saved on this device.")}</p>
    </article>
  );
}

function OfflineCard() {
  const { step, done, total } = useOffline();
  return (
    <article className="settings-sound">
      <h3 className="row"><CloudDownload /> {t("Use without internet")}</h3>
      <p className="avatar-note">{t("Saves the site on this device, so it opens with no internet. Turn it on once on each phone or computer.")}</p>
      {!offlineSupported ? <p role="status">{t("This browser can't save the site. Try Chrome or Safari, not a private window.")}</p> : <>
        <p className="avatar-note">{t("Download about 50 MB. Friends, study rooms, the leaderboard and Professor AI's answers still need the internet.")}</p>
        {step === "saving" && <progress max={total || 1} value={done} aria-label={t("Use without internet")} />}
        {step !== "off" && <p role={step === "saving" ? undefined : "status"}>{
          step === "saving" ? t("Downloading… {n}%. Keep this page open.").replace("{n}", String(total ? Math.floor((done / total) * 100) : 0))
          : step === "ready" ? t("Ready. The site opens without internet on this device and updates itself when you are online.")
          : t("The download stopped. Check your internet and free space, then continue.")}</p>}
        <div className="row">
          {(step === "off" || step === "stopped") && <button className="action" onClick={turnOn}>{t(step === "off" ? "Turn on" : "Continue download")}</button>}
          {step !== "off" && <button onClick={turnOff}>{t("Turn off")}</button>}
        </div>
      </>}
    </article>
  );
}

export function Settings() {
  const [v, set] = useState(volumes), lang = useLang();
  const change = (part: "effects" | "music", value: number) => { const next = { ...v, [part]: value / 100 }; set(next); setVolumes(next); };
  return (
    <div className="settings-grid">
    <Appearance />
    <div className="settings-stack">
    <article className="settings-sound">
      <h3 className="row">{t("Language")}</h3>
      <div className="row" role="radiogroup" aria-label={t("Language")}>
        {([["en", "English"], ["ar", "العربية"]] as const).map(([l, name]) => (
          <button key={l} role="radio" aria-checked={lang === l} className={lang === l ? "action" : ""} onClick={() => applyLang(l)}>{name}</button>
        ))}
      </div>
    </article>
    {!!import.meta.env.VITE_SUPABASE_URL && <PushCard />}
    <OfflineCard />
    <BackupCard />
    {!!import.meta.env.VITE_SUPABASE_URL && <SyncCard />}
    </div>
    <NoorSettingsCard />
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
    <article className="settings-sound donate">
      <svg className="donate-ecg" viewBox="0 0 600 120" preserveAspectRatio="none" aria-hidden="true"><path d="M0 66H70l12-14 12 14h22l10 12 16-68 18 96 12-40h26l16-18 16 18H350l12-14 12 14h22l10 12 16-68 18 96 12-40h26l16-18 16 18H600" /></svg>
      <span className="donate-heart" aria-hidden="true"><Heart /></span>
      <div>
        <h3>{t("Support MEDQUEST")}</h3>
        <a className="action" href={donate} target="_blank" rel="noopener noreferrer"><Heart /> {t("Donate with InstaPay")}</a>
        <p>{t("Your support helps us keep improving MEDQUEST. A project that grows without funding may have to stop.")}</p>
      </div>
    </article>
    </div>
  );
}
