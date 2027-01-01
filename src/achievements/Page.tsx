import { useEffect, useState } from "react";
import { Crown, Star, Trophy } from "lucide-react";
import { grant } from "../wallet";
import { monsters } from "../battle/fight";
import { achievements as battleRows, claim as claimBattle, readRecord } from "../battle/achievements";
import { addTitle, claimStar, readRec, rewards, rows, sections, type Section } from "./engine";
import "./page.css";
import { tr } from "../i18n";
import { trf } from "../hospital/words";
import { RewardCard } from "../Prize";
import { quiet } from "../dailyGift";
import { supabase } from "../cloud/client";
import { deviceOwner, sync } from "../cloud/studySync";

type Item = { id: string; section: Section; name: string; about: string; tiers: readonly number[]; title?: string; progress: number; stars: number; claimed: number; battle?: boolean };
const battleTitle: Record<string, string> = { flawless: tr("Untouchable") }; // third star of Untouchable pays this title

// Every achievement in one place: tabs per section, three stars each, the hardest of a section also pays a title.
export default function AchievementsPage() {
  const [, tick] = useState(0), [popup, setPopup] = useState<{ name: string; reward: { xp: number; coins: number; pills: number; boost?: boolean }; title?: string } | null>(null), [tab, setTab] = useState<Section>(sections[0]);
  // Stars belong to the account. Claiming waits until this device has heard from the account, and is off when the progress here belongs to another account.
  const [foreign, setForeign] = useState(false);
  useEffect(() => {
    let live = true;
    void (async () => {
      const user = (await supabase?.auth.getSession())?.data.session?.user.id, owner = deviceOwner();
      if (live && user && owner && owner !== user) return setForeign(true);
      await sync();
      if (live) tick((n) => n + 1);
    })();
    return () => { live = false; };
  }, []);
  useEffect(() => {
    const f = () => tick((n) => n + 1), events = ["medquest:ach", "medquest:cards", "storage"];
    events.forEach((e) => window.addEventListener(e, f));
    return () => events.forEach((e) => window.removeEventListener(e, f));
  }, []);
  const items: Item[] = [
    ...rows(localStorage),
    ...battleRows(readRecord(localStorage), monsters).map((a) => ({ ...a, section: "Game Arena" as Section, title: battleTitle[a.id], battle: true })),
  ];
  const titles = readRec(localStorage).titles, stars = items.reduce((n, a) => n + a.claimed, 0), total = items.length * 3;
  const mine = items.filter((a) => a.section === tab).sort((a, b) => Number(b.stars > b.claimed) - Number(a.stars > a.claimed) || Number(a.claimed === 3) - Number(b.claimed === 3));
  function take(a: Item) {
    const r = a.battle ? (() => { const x = claimBattle(localStorage, a.id, monsters); return x && { reward: x, title: a.claimed === 2 ? a.title : undefined }; })() : claimStar(localStorage, a.id);
    if (!r) return;
    if (a.battle && r.title) addTitle(localStorage, r.title);
    quiet.until = Date.now() + 1500; // the reward card is the celebration, so the header coin and pill bursts skip this grant
    grant(localStorage, r.reward);
    void sync(false); // tell the account now, so another device cannot claim the same star
    tick((n) => n + 1);
    setPopup({ name: a.name, reward: { xp: r.reward.xp, coins: r.reward.coins, pills: r.reward.pills, boost: "boost" in r.reward }, title: r.title });
  }
  return (
    <article className="ap">
      <div className="ap-hero">
        <Trophy className="ap-trophy" aria-hidden="true" />
        <div className="ap-hero-main">
          <h3>{tr("Achievements")}</h3>
          <div className="ap-meter" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={stars}><i style={{ width: `${(100 * stars) / total}%` }} /></div>
          <small>{stars} / {total} stars claimed</small>
        </div>
        <div className="ap-titles">
          <small>{tr("Titles")}</small>
          {titles.length ? titles.map((t) => <span key={t}><Crown aria-hidden="true" /> {t}</span>) : <em>{tr("Finish the hardest achievement of a section to earn one")}</em>}
        </div>
      </div>
      {popup && <RewardCard {...popup} close={() => setPopup(null)} />}
      <div className="ap-tabs" role="tablist">
        {sections.map((s) => {
          const list = items.filter((a) => a.section === s), got = list.reduce((n, a) => n + a.claimed, 0), ready = list.some((a) => a.stars > a.claimed);
          return <button key={s} role="tab" aria-selected={s === tab} className={`${s === tab ? "on" : ""}${ready ? " ready" : ""}`} onClick={() => setTab(s)}>{s}<small>{got}/{list.length * 3}</small></button>;
        })}
      </div>
      <div className="ap-grid">
        {mine.map((a) => {
          const next = a.tiers[a.stars], waiting = a.stars > a.claimed, r = rewards[Math.min(a.claimed, 2)];
          return (
            <div key={a.id} className={`ap-card${a.claimed === 3 ? " done" : ""}${waiting ? " waiting" : ""}`}>
              {a.title && <span className="ap-title"><Crown aria-hidden="true" /> {a.title}</span>}
              <div className="ap-stars" aria-label={`${a.stars} of 3 stars`}>
                {a.tiers.map((t, i) => <Star key={t} className={i < a.claimed ? "claimed" : i < a.stars ? "ready" : ""} />)}
              </div>
              <b>{a.name}</b>
              <p>{a.about}</p>
              {next ? (
                <div className="ap-bar"><span><i style={{ width: `${Math.min(100, (100 * a.progress) / next)}%` }} /></span><small>{a.progress.toLocaleString()} / {next.toLocaleString()}</small></div>
              ) : <small className="ap-all">{tr("All stars earned")}</small>}
              {waiting && foreign ? <small className="ap-reward">{tr("This device's progress belongs to another account.")}</small> : waiting
                ? <button className="action" onClick={() => take(a)}>{trf("Claim star {n}", { n: a.claimed + 1 })}</button>
                : a.claimed < 3 && <small className="ap-reward">{trf("Next: {xp} XP · {coins} coins · {pills} pills", { xp: r.xp, coins: r.coins, pills: r.pills })}{a.claimed === 2 ? ` · ${tr("Double XP")}` : ""}</small>}
            </div>
          );
        })}
      </div>
      <p className="ap-foot">{tr("Battle wins count from 5 questions up. Progress is kept on this device.")} {tr("Stars you claim are saved on your account, so each star is paid once.")}</p>
    </article>
  );
}
