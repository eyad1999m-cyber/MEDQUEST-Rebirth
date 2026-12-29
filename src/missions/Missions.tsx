import { useState, type CSSProperties } from "react";
import { Bomb, CalendarDays, CheckCircle2, Clock, FlaskConical, Gem, Gift, MessageCircleQuestion, Skull, Sun, Target, Timer } from "lucide-react";
import { grant, type DrinkId } from "../wallet";
import { DrinkReveal } from "./Drinks";
import { bonus, bonusId, claim, rewards, sizes, type Mission, type Period } from "./missions";
import { countdown, useMissions } from "./useMissions";
import { RewardCard } from "../Prize";
import { quiet } from "../dailyGift";
import "./missions.css";
import { tr } from "../i18n";

const icons: Record<string, typeof Sun> = { focus: FlaskConical, sessions: Timer, days: CalendarDays, correct: CheckCircle2, answers: MessageCircleQuestion, win: Skull, defuse: Bomb, restore: Gem };
export const MissionIcon = ({ m }: { m: Mission }) => { const Icon = icons[m.key.split("-")[0]] ?? Target; return <Icon />; };
const fmt = (m: Mission, n: number) => (m.unit === "min" && m.goal >= 60 ? `${Math.floor(n / 60)}h ${n % 60 ? `${n % 60}m` : ""}`.trim() : String(n));
export const amount = (m: Mission) => `${fmt(m, m.progress)} / ${fmt(m, m.goal)}`;
const title: Record<Period, string> = { daily: "Daily missions", weekly: "Weekly missions" };

// Missions page: 3 daily and 5 weekly missions picked at random for the period, each claimed once.
export default function MissionsPage() {
  const all = useMissions(), [burst, setBurst] = useState<{ id: string; text: string } | null>(null), [won, setWon] = useState<DrinkId | null>(null), [gift, setGift] = useState<{ name: string; xp: number; coins: number; drink?: DrinkId } | null>(null);
  function take(list: Mission[], id: string) {
    const r = claim(localStorage, list, id);
    if (!r) return;
    const isBonus = id === bonusId("daily") || id === bonusId("weekly");
    if (isBonus) quiet.until = Date.now() + 1500; // the gift card is the celebration, so the header coin burst skips this grant
    grant(localStorage, r);
    if (isBonus) { setGift({ name: tr(id === bonusId("daily") ? "Daily missions" : "Weekly missions"), xp: r.xp, coins: r.coins, drink: (r as { drink?: DrinkId }).drink }); all.refresh(); return; }
    setBurst({ id, text: [r.xp && `+${r.xp} XP`, r.coins && `+${r.coins} coins`].filter(Boolean).join(" · ") });
    all.refresh();
    const d = (r as { drink?: DrinkId }).drink;
    if (d) setTimeout(() => setWon(d), 900); // let the coin burst play first
  }
  return (
    <div className="missions-page">
      <p className="mp-intro">{tr("New missions every day at midnight and every Saturday. Finish them for XP and coins.")}</p>
      {(["daily", "weekly"] as const).map((p) => {
        const list = all[p], allClaimed = list.every((m) => m.claimed), b = bonusId(p), bonusTaken = all.claimed.includes(b);
        return (
          <section key={p} className={`mp-set ${p}`}>
            <div className="mp-set-head">
              <h2>{p === "daily" ? <Sun /> : <CalendarDays />}{title[p]}<small>{list.filter((m) => m.claimed).length} / {sizes[p]}</small></h2>
              <span className="mp-timer" role="timer" aria-label={`${title[p]} reset in ${countdown(all.left(p))}`}><Clock />{countdown(all.left(p))}</span>
            </div>
            <div className="mp-grid">
              {list.map((m) => (
                <article key={m.id} className={`mp-card${m.done ? " done" : ""}${m.claimed ? " claimed" : ""}`}>
                  <span className="mp-icon"><MissionIcon m={m} /></span>
                  <b>{m.title}</b>
                  <div className="mp-bar" role="progressbar" aria-label={m.title} aria-valuemin={0} aria-valuemax={m.goal} aria-valuenow={m.progress}><i style={{ width: `${(100 * m.progress) / m.goal}%` }} /></div>
                  <div className="mp-foot">
                    <small>{amount(m)}</small>
                    {m.claimed ? <span className="mp-stamp">{tr("Claimed")}</span>
                      : m.done ? <button className="mp-claim" onClick={() => take(list, m.id)}><Gift />{tr("Claim")}</button>
                      : <small className="mp-reward">{rewards[p].xp} XP · {rewards[p].coins} coins</small>}
                  </div>
                  {burst?.id === m.id && <Burst text={burst.text} />}
                </article>
              ))}
            </div>
            <div className={`mp-bonus${allClaimed && !bonusTaken ? " ready" : ""}${bonusTaken ? " claimed" : ""}`}>
              <Gift />
              <span>Finish all {sizes[p]}: {[bonus[p].xp && `${bonus[p].xp} XP`, `${bonus[p].coins} coins`].filter(Boolean).join(" · ")} + a surprise drink</span>
              {bonusTaken ? <span className="mp-stamp">{tr("Claimed")}</span> : allClaimed ? <button className="mp-claim" onClick={() => take(list, b)}><Gift />{tr("Claim bonus")}</button> : null}
              {burst?.id === b && <Burst text={burst.text} />}
            </div>
          </section>
        );
      })}
      {gift && <RewardCard name={gift.name} reward={{ xp: gift.xp, coins: gift.coins, pills: 0 }} close={() => { const d = gift.drink; setGift(null); if (d) setWon(d); }} />}
      {won && <DrinkReveal id={won} close={() => setWon(null)} />}
      <p className="avatar-note">{tr("Counted on this device: Focus Lab sessions, answers in every game, battle wins (5 questions or more), bombs defused and memories restored.")}</p>
    </div>
  );
}

function Burst({ text }: { text: string }) {
  return (
    <div className="mp-burst" role="status" aria-live="polite">
      {Array.from({ length: 10 }, (_, i) => <i key={i} style={{ "--a": `${i * 36}deg` } as CSSProperties}>✦</i>)}
      <strong>{text}</strong>
    </div>
  );
}
