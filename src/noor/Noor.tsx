import { useContext, useEffect, useState } from "react";
import { ExternalLink, MoonStar, Play, X } from "lucide-react";
import { CardContext } from "../cloud/card";
import { readTour } from "../guide/tour";
import type { Say } from "../guide/tips";
import { getLang, tr } from "../i18n";
import { href } from "../navigation";
import { today } from "../planner/plan";
import { Modal } from "../ui";
import { items, sources, type Item, type Moment, type Mood } from "./content";
import { readNoor, saveNoor, take, type NoorSettings, type Often } from "./noor";
import "./noor.css";

const say = (s: Say) => s[getLang() === "ar" ? 1 : 0];
const NOOR = "medquest:noor";
type Show = { moment: "before"; item: Item; begin: () => void } | { moment: "break"; item: Item | null };
const send = (detail: Show) => { dispatchEvent(new CustomEvent(NOOR, { detail })); };
/** Runs `begin` now, or after the reminder the student can skip. */
export function beforeStudy(begin: () => void) {
  const item = take(localStorage, "before", today());
  if (item) send({ moment: "before", item, begin }); else begin();
}
export const breakStarted = () => send({ moment: "break", item: take(localStorage, "break", today()) });
export const breakEnded = () => send({ moment: "break", item: null });

const kinds: Record<Item["kind"], string> = { ayah: "Qur'an", hadith: "Hadith", dua: "Du'a from the Sunnah", dhikr: "Dhikr from the Sunnah", general: "General du'a, not a hadith" };
/** The words, where they are from, what they mean and one practical line. */
function Words({ item, short }: { item: Item; short?: boolean }) {
  return (
    <div className="noor-words">
      <small className="noor-kind">{tr(kinds[item.kind])}</small>
      <blockquote lang="ar" dir="rtl">{item.kind === "ayah" ? `﴿${item.text}﴾` : `«${item.text}»`}</blockquote>
      {item.kind !== "general" && <p className="noor-source">
        {sources(item).map((s) => <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer"><bdi>{say(s.label)}</bdi> <ExternalLink /></a>)}
        {item.hadith && <span>{tr("Grade: sahih (authentic)")}{item.part && <> · {tr("Part of a longer hadith")}</>}</span>}
      </p>}
      {!short && <p className="noor-meaning">{say(item.meaning)}</p>}
      <p className="noor-message">{say(item.message)}</p>
      {short ? <details className="noor-why"><summary>{tr("Why these words?")}</summary><p>{say(item.why)}</p></details>
        : <div className="noor-why"><b>{tr("Why these words?")}</b><p>{say(item.why)}</p></div>}
    </div>
  );
}

/** Shows the reminders: a small card in the corner on the first opening of the day and in breaks, and a skippable one before a study timer. */
export function Noor() {
  const no = useContext(CardContext)?.card.student_no ?? null;
  const [card, setCard] = useState<{ moment: Moment; item: Item } | null>(null), [before, setBefore] = useState<{ item: Item; begin: () => void } | null>(null);
  useEffect(() => {
    const open = () => {
      if (document.hidden || readTour(localStorage, no) !== null) return; // the first-run tour speaks first
      const item = take(localStorage, "open", today());
      if (item) setCard({ moment: "open", item });
    };
    const on = (e: Event) => {
      const d = (e as CustomEvent<Show>).detail;
      if (d.moment === "before") { setCard(null); setBefore(d); }
      else if (d.item) setCard({ moment: "break", item: d.item });
      else setCard((c) => (c?.moment === "break" ? null : c));
    };
    const left = () => { setBefore(null); setCard(null); }; // Back pressed: the timer is not started. The card never follows the student to another page
    open();
    addEventListener(NOOR, on); addEventListener("hashchange", left); document.addEventListener("visibilitychange", open);
    return () => { removeEventListener(NOOR, on); removeEventListener("hashchange", left); document.removeEventListener("visibilitychange", open); };
  }, [no]);
  if (before) {
    const go = () => { setBefore(null); before.begin(); };
    return (
      <Modal title="🌙 NOOR" close={go}>
        <Words item={before.item} />
        <div className="noor-actions">
          <button className="action" autoFocus onClick={go}><Play /> {tr("START STUDYING")}</button>
          <button className="noor-plain" onClick={go}>{tr("Skip")}</button>
        </div>
      </Modal>
    );
  }
  if (!card) return null;
  return (
    <section className="noor-card" key={card.item.id} aria-label="NOOR">
      <div className="split"><b className="row"><MoonStar /> NOOR</b><button aria-label={tr("Close")} onClick={() => setCard(null)}><X /></button></div>
      <Words item={card.item} short={card.moment === "break" || innerWidth <= 600} />
      <a className="noor-plain" href={href("Settings")} onClick={() => setCard(null)}>{tr("Change or turn off reminders")}</a>
    </section>
  );
}

const moods: [Mood, string][] = [["lazy", "I can't start"], ["anxious", "Exam anxiety"], ["motivation", "I need motivation"], ["knowledge", "I want to learn"]];
/** Dashboard strip: the student says how they feel and gets words that fit. */
export function NoorSupport() {
  const [now, setNow] = useState<{ mood: Mood; at: number } | null>(null);
  if (!readNoor(localStorage).on) return null;
  const list = now ? items.filter((i) => i.moods.includes(now.mood)) : [];
  return (
    <article className="noor-support">
      <h2 className="row"><MoonStar /> NOOR</h2>
      <p>{tr("How do you feel about studying now?")}</p>
      <div className="noor-moods">{moods.map(([mood, name]) => <button key={mood} onClick={() => setNow({ mood, at: 0 })}>{tr(name)}</button>)}</div>
      {now && <Modal title={tr(moods.find(([m]) => m === now.mood)![1])} close={() => setNow(null)}>
        <Words item={list[now.at % list.length]} />
        <div className="noor-actions">
          <a className="action" href={href("Focus Lab")}><Play /> {tr("Go to the study timer")}</a>
          <button className="noor-plain" onClick={() => setNow({ ...now, at: now.at + 1 })}>{tr("Show me another")}</button>
        </div>
      </Modal>}
    </article>
  );
}

export function NoorSettingsCard() {
  const [s, set] = useState<NoorSettings>(() => readNoor(localStorage));
  const change = (c: Partial<NoorSettings>) => set(saveNoor(localStorage, c));
  const box = (k: "on" | "open" | "before" | "break", label: string) => (
    <label className="noor-check"><input type="checkbox" checked={s[k]} disabled={k !== "on" && !s.on} onChange={(e) => change({ [k]: e.target.checked })} /> {tr(label)}</label>
  );
  return (
    <article className="settings-sound set-noor">
      <h3 className="row"><MoonStar /> {tr("NOOR: Islamic reminders")}</h3>
      <p className="avatar-note">{tr("Short ayat, hadiths and du'as with their sources. They never give or take XP or coins.")}</p>
      {box("on", "Show Islamic reminders")}
      {box("open", "When I open the app (once a day)")}
      {box("before", "Before a study session")}
      {box("break", "During the break")}
      <label>{tr("How often before sessions and in breaks")}
        <select value={s.often} disabled={!s.on} onChange={(e) => change({ often: e.target.value as Often })}>
          <option value="always">{tr("Every time")}</option>
          <option value="second">{tr("Every second time")}</option>
          <option value="day">{tr("Once a day")}</option>
        </select>
      </label>
      <p className="avatar-note">{tr("Saved on this device.")}</p>
    </article>
  );
}
