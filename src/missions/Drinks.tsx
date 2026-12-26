import { useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { quiet } from "../dailyGift";
import { CardContext } from "../cloud/card";
import { CircleAlert, Coffee, CupSoda, Flame, Image as ImageIcon, Leaf, PawPrint, Shield, Shirt, Swords, Type, Zap, type LucideIcon } from "lucide-react";
import { buy, drink, drinks, grant, prices, useWallet, type DrinkId } from "../wallet";
import { playCoins, playDrink, playPills, playReveal } from "../battle/sfx";
import { href, INVENTORY_TAB } from "../navigation";
import { claimPlanDay, drops, planDrops } from "./missions";
import { countdown } from "./useMissions";
import { departments, MAX_LEVEL, writeLevels } from "../hospital/departments";
import { gateLevel, level } from "../levels";
import MyStuff from "../shop/MyStuff";
import "../levels.css";
import { Confetti } from "../Confetti";
import { bump } from "../achievements/engine.ts";
import { tr } from "../i18n";

// Boost drinks. Icons stand in if a drink picture fails to load.
const looks: Record<DrinkId, { icon: LucideIcon; rarity: string }> = {
  tea: { icon: Leaf, rarity: tr("Common") },
  coffee: { icon: Coffee, rarity: tr("Uncommon") },
  nescafe: { icon: CupSoda, rarity: tr("Rare") },
  redbull: { icon: Zap, rarity: tr("Epic") },
  monster: { icon: Flame, rarity: tr("Legendary") },
};
const ids = Object.keys(drinks) as DrinkId[];
const testBuild = import.meta.env.DEV || import.meta.env.MODE === "preview";
// Test tools: test builds only, and only for admin accounts (profiles.is_admin, migration 0003).
const useTestTools = () => testBuild && !!(useContext(CardContext)?.card as { is_admin?: boolean } | undefined)?.is_admin;
// preview/all: one click gives this browser a rich test account (device-only localStorage).
function fillTestAccount() {
  grant(localStorage, { xp: 400000, coins: 100000, pills: 5000 });
  for (let i = 0; i < 20; i++) ids.forEach((id) => grant(localStorage, { xp: 0, coins: 0, drink: id }));
  localStorage.setItem("medquest.items.v1", JSON.stringify({ hint: 99, fifty: 99, shield: 99, heart: 99 }));
  writeLevels(localStorage, Object.fromEntries(departments.map((d) => [d.id, MAX_LEVEL])) as Parameters<typeof writeLevels>[1]);
  dispatchEvent(new Event("medquest:wallet"));
}
export function effect(id: DrinkId) {
  const d = drinks[id], what = d.xp > 1 && d.coins > 1 ? `${d.xp}× XP & coins` : d.xp > 1 ? `${d.xp}× XP` : `${d.coins}× coins`;
  return `${what} · ${d.minutes} min`;
}
const chance = (id: DrinkId) => (["daily", "weekly"] as const).map((p) => `${p === "daily" ? "Daily" : "Weekly"} ${drops[p].find(([d]) => d === id)?.[1] ?? 0}%`).join(" · ");
function useNow() {
  const [now, set] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => set(Date.now()), 1000); return () => clearInterval(t); }, []);
  return now;
}
const art = (id: DrinkId) => `./drinks/${id}.webp`; // owner art, cut by scripts/drink-art.py
export function DrinkIcon({ id }: { id: DrinkId }) {
  const Icon = looks[id].icon;
  const [broken, setBroken] = useState(false);
  return <span className={`drink-icon ${id}${broken ? "" : " has-art"}`}>{broken ? <Icon /> : <img decoding="async" src={art(id)} alt="" onError={() => setBroken(true)} />}</span>;
}

// Drinking: the drink tilts to the mouth, empties, then bursts into a ring of its colour while the boost text rises.
export function DrinkUse({ id, done }: { id: DrinkId; done: () => void }) {
  useEffect(() => { playDrink(id); const t = setTimeout(done, 2600); return () => clearTimeout(t); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={`drink-use ${id}`} role="status" aria-label={`${drinks[id].name}: ${effect(id)}`} onClick={done}>
      <div className="drink-use-cup"><DrinkIcon id={id} /></div>
      <span className="drink-ring" /><span className="drink-ring late" />
      {Array.from({ length: 16 }, (_, i) => <i key={i} className="drink-spark" style={{ "--a": `${i * 22.5}deg`, "--d": `${(i % 4) * 40}ms` } as CSSProperties} />)}
      <strong>{effect(id)}</strong>
    </div>
  );
}
// Drinks one and plays the animation; the boost starts at once.
export function useDrinking(after?: () => void) {
  const [using, setUsing] = useState<DrinkId | null>(null);
  const start = (id: DrinkId) => { if (drink(localStorage, id)) { bump(localStorage, "drinks.used"); setUsing(id); } };
  return { start, overlay: using && <DrinkUse id={using} done={() => { setUsing(null); after?.(); }} /> };
}

// Header chip while a drink is running.
export function DrinkChip() {
  const w = useWallet(), now = useNow();
  if (!w.drink || now >= w.drink.until) return null;
  return (
    <a className={`drink-chip ${w.drink.id}`} href={href("Inventory")} title={`${drinks[w.drink.id].name} is active`}>
      <DrinkIcon id={w.drink.id} />{effect(w.drink.id).split(" · ")[0]} · {countdown(w.drink.until - now)}
    </a>
  );
}

// Inventory page: drinks the student owns, drunk one at a time.
const invTabs = [["drinks", "Drinks", CupSoda], ["weapons", "Weapons", Swords], ["helpers", "Battle helpers", Shield], ["looks", "Frames & backgrounds", ImageIcon], ["pets", "Pets", PawPrint], ["skins", "Student skins", Shirt], ["names", "Names", Type]] as const;
export default function Inventory() {
  const w = useWallet(), now = useNow(), running = w.drink && now < w.drink.until ? w.drink : null, testTools = useTestTools();
  const sip = useDrinking(), [reveal, setReveal] = useState<DrinkId | null>(null), [help, setHelp] = useState(false), [tab, setTab] = useState<(typeof invTabs)[number][0]>(() => invTabs.find(([k]) => k === sessionStorage.getItem(INVENTORY_TAB))?.[0] ?? "drinks");
  useEffect(() => sessionStorage.removeItem(INVENTORY_TAB), []);
  const drinkCount = ids.reduce((n, d) => n + (w.drinks[d] ?? 0), 0);
  return (
    <div className="shop-page">
      <section className="shop-hero-bar">
        <div><small>{tr("MEDQUEST Inventory")}</small><h2>{tr("Everything you own")}</h2><p>{tr("Drink, wear and switch your things here. Buy new ones in the Shop.")}</p></div>
        <div className="shop-balances"><span><DrinkIcon id="coffee" />{drinkCount}<small>drinks</small></span><span><PillIcon />{w.pills}<small>{tr("pills")}</small></span></div>
      </section>
      <div className="shop-tabs" role="tablist" aria-label={tr("Inventory")}>
        {invTabs.map(([k, label, Icon]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}><Icon />{label}</button>)}
      </div>
      {tab !== "drinks" ? <MyStuff tab={tab} /> : <div className="drinks-page">
      <div className="drink-head">
        <p className="mp-intro">{tr("Drink one when you are ready to study: the boost starts right away.")}</p>
        <span className="pill-balance"><PillIcon />{w.pills} pills</span>
        <button className={`drink-help${help ? " on" : ""}`} aria-expanded={help} aria-label={tr("How to get drinks")} onClick={() => setHelp(!help)}><CircleAlert /></button>
      </div>
      {help && <HowToGet />}
      {running && (
        <div className={`drink-active ${running.id}`} role="status">
          <DrinkIcon id={running.id} />
          <div><b>{drinks[running.id].name} is active</b><small>{effect(running.id).split(" · ")[0]}</small></div>
          <span className="mp-timer">{countdown(running.until - now)}</span>
        </div>
      )}
      <div className="drink-grid">
        {ids.map((id) => {
          const n = w.drinks[id] ?? 0;
          return (
            <article key={id} className={`drink-card ${id}${n ? "" : " empty"}`}>
              <span className="drink-rarity">{looks[id].rarity}</span>
              <DrinkIcon id={id} />
              <b>{drinks[id].name}</b>
              <small>{effect(id)}</small>
              <small className="drink-odds">{chance(id)}</small>
              <strong className="drink-count">× {n}</strong>
              <button className="mp-claim" disabled={!n || !!running} onClick={() => sip.start(id)}>
                {tr("Drink")}
              </button>
            </article>
          );
        })}
      </div>
      {testTools && (
        <section className="drink-test">
          <b>Test tools (preview only)</b>
          <div className="row">
            <button className="drink-keep" onClick={fillTestAccount}>{tr("Fill test account")}</button>
            <small>Level 101, 100,000 coins, 5,000 pills, 20 of every drink, 99 battle items, every hospital department at level {MAX_LEVEL}</small>
          </div>
          <div className="row">
            <button className="drink-keep" onClick={() => ids.forEach((id) => grant(localStorage, { xp: 0, coins: 0, drink: id }))}>{tr("+1 of every drink")}</button>
            <button className="drink-keep" disabled={!running} onClick={() => { const x = JSON.parse(localStorage.getItem("medquest.rewards.v1") ?? "{}"); x.drink = null; localStorage.setItem("medquest.rewards.v1", JSON.stringify(x)); dispatchEvent(new Event("medquest:wallet")); }}>{tr("End the running drink")}</button>
          </div>
          <div className="row">
            <small>{tr("Finish a plan day of:")}</small>
            {[1, 3, 5, 7].map((h) => <button key={h} className="drink-keep" onClick={() => { const d = claimPlanDay(localStorage, `test-${Date.now()}`, h * 60); if (d) { grant(localStorage, { xp: 0, coins: 0, drink: d }); setReveal(d); } }}>{h} h</button>)}
            <button className="drink-keep" onClick={() => grant(localStorage, { xp: 0, coins: 0, pills: 50 })}>{tr("+50 pills")}</button>
            <button className="drink-keep" onClick={() => grant(localStorage, { xp: 0, coins: 100 })}>{tr("+100 coins")}</button>
          </div>
          <div className="row">
            <small>{tr("Win a drink:")}</small>
            {ids.map((id) => <button key={id} className={`drink-keep ${id}`} onClick={() => { grant(localStorage, { xp: 0, coins: 0, drink: id }); setReveal(id); }}>{drinks[id].name}</button>)}
          </div>
        </section>
      )}
      {reveal && <DrinkReveal id={reveal} close={() => setReveal(null)} />}
      {sip.overlay}
      <p className="avatar-note">{tr("One drink at a time. Boosts multiply XP and coins from new right answers; mission and achievement rewards stay as they are. Double XP from achievements does not add to a drink: the stronger one counts.")}</p>
      </div>}
    </div>
  );
}

// Shown after a set bonus drops a drink. The drink is already in the Inventory; "Drink now" uses it.
export function DrinkReveal({ id, close }: { id: DrinkId; close: () => void }) {
  const w = useWallet(), busy = !!w.drink && Date.now() < w.drink.until, sip = useDrinking(close);
  const card = useRef<HTMLDivElement>(null);
  useEffect(() => playReveal(id), [id]);
  if (sip.overlay) return sip.overlay;
  return (
    <div className="drink-reveal" role="dialog" aria-modal="true" aria-label={`You won ${drinks[id].name}`}>
      <Confetti target={card} />
      <div className={`drink-reveal-card ${id}`} ref={card}>
        <span className="drink-rays" aria-hidden="true" />
        <small className="drink-rarity">{looks[id].rarity} drink</small>
        <DrinkIcon id={id} />
        <h2>{drinks[id].name}</h2>
        <p>{effect(id)}</p>
        <div className="row drink-actions">
          <button className="mp-claim" disabled={busy} title={busy ? "Another drink is still running" : undefined} onClick={() => sip.start(id)}>{tr("Drink now")}</button>
          <button className="drink-keep" onClick={close} autoFocus>{tr("Keep in Inventory")}</button>
        </div>
      </div>
    </div>
  );
}

const pct = (n: number) => `${n}%`;
// The "!" panel: the three ways to get drinks, with every chance shown.
function HowToGet() {
  return (
    <section className="drink-how">
      <div>
        <h3>{tr("1 · Missions")}</h3>
        <p>{tr("Finish all 3 daily missions or all 5 weekly missions, then claim the bonus: it drops a random drink.")}</p>
        <small>Daily: {drops.daily.map(([d, n]) => `${drinks[d].name} ${pct(n)}`).join(" · ")}</small>
        <small>Weekly: {drops.weekly.map(([d, n]) => `${drinks[d].name} ${pct(n)}`).join(" · ")}</small>
      </div>
      <div>
        <h3>{tr("2 · Study Plan")}</h3>
        <p>{tr("Finish every task of a day in your Study Plan for a gift drink. The more hours that day had, the better your luck.")}</p>
        <table><thead><tr><th>{tr("Day")}</th>{ids.map((d) => <th key={d}>{drinks[d].name}</th>)}</tr></thead>
          <tbody>{planDrops.map((p, i) => <tr key={p.fromHours}><td>{i < planDrops.length - 1 ? `${p.fromHours}-${planDrops[i + 1].fromHours} h` : `${p.fromHours} h +`}</td>{ids.map((d) => <td key={d}>{pct(p.table.find(([x]) => x === d)?.[1] ?? 0)}</td>)}</tr>)}</tbody>
        </table>
      </div>
      <div>
        <h3>{tr("3 · Shop")}</h3>
        <p>Every achievement star gives pills (2, 5, then 12). Spend them in the Shop on the exact drink you want.</p>
        <small>{ids.map((d) => `${drinks[d].name} ${prices[d]}`).join(" · ")} pills</small>
      </div>
    </section>
  );
}

// Shop: pills for drinks.
export function Shop() {
  const w = useWallet(), [got, setGot] = useState<DrinkId | null>(null), lvl = level(w.xp);
  return (
    <div className="drinks-page">
      <div className="drink-head">
        <p className="mp-intro">{tr("Earn pills from achievement stars and trade them for the drink you want.")}</p>
        <span className="pill-balance"><PillIcon />{w.pills} pills</span>
      </div>
      <div className="drink-grid">
        {ids.map((id) => {
          const short = prices[id] - w.pills, need = gateLevel("drink", id), locked = lvl < need;
          return (
            <article key={id} className={`drink-card ${id}${locked ? " locked" : ""}`}>
              <span className="drink-rarity">{looks[id].rarity}</span>
              <DrinkIcon id={id} />
              <b>{drinks[id].name}</b>
              <small>{effect(id)}</small>
              <strong className="drink-count"><PillIcon /> {prices[id]}</strong>
              <button className="mp-claim" disabled={locked || short > 0} onClick={() => buy(localStorage, id) && setGot(id)}>{locked ? `Level ${need}` : short > 0 ? `${short} more pills` : "Buy"}</button>
            </article>
          );
        })}
      </div>
      {got && <DrinkReveal id={got} close={() => setGot(null)} />}
      <p className="avatar-note">You own {ids.reduce((n, d) => n + (w.drinks[d] ?? 0), 0)} drinks. They wait in the Inventory until you drink them.</p>
    </div>
  );
}

export const PillIcon = () => <img decoding="async" className="pill-img" src="./pill.webp" alt="" />;

// A premium gain burst (pills or coins): rays, a spinning hero, a ring, small copies flying out, "+N".
function GainBurst({ amount, label, art, kind, close }: { amount: number; label: string; art: (cls: string, style?: CSSProperties) => ReactNode; kind: string; close: () => void }) {
  useEffect(() => { const t = setTimeout(close, 2600); return () => clearTimeout(t); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={`pill-gain ${kind}`} role="status" aria-label={`+${amount} ${label}`} onClick={close}>
      <span className="pill-rays" aria-hidden="true" />
      <span className="pill-ring" />
      {art("pill-hero")}
      {Array.from({ length: 10 }, (_, i) => <span key={i}>{art("pill-fly", { "--a": `${i * 36 + 10}deg`, "--d": `${0.55 + (i % 5) * 0.05}s` } as CSSProperties)}</span>)}
      <strong>+{amount.toLocaleString("en-US")} {label}</strong>
    </div>
  );
}
// Plays its sound and returns how much a value just went up (0 when it did not).
function useGain(value: number, sound: () => void) {
  const last = useRef(value), [gain, setGain] = useState(0);
  useEffect(() => {
    if (value > last.current && Date.now() > quiet.until) { setGain(value - last.current); sound(); }
    last.current = value;
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  return [gain, () => setGain(0)] as const;
}
const pillArt = (cls: string, style?: CSSProperties) => <img decoding="async" className={cls} style={style} src="./pill.webp" alt="" />;
const coinArt = (cls: string, style?: CSSProperties) => <i className={`${cls} big-coin`} style={style}>✦</i>;

// Header balances. Whenever pills or coins go up, from anywhere, the gain burst plays once.
export function PillChip() {
  const { pills } = useWallet(), [gain, done] = useGain(pills, playPills);
  return (
    <>
      <a className={`pill-chip${gain ? " bump" : ""}`} href={href("Shop")} aria-label={`${pills} pills, open the Shop`}><PillIcon />{pills}</a>
      {gain > 0 && <GainBurst amount={gain} label="pills" art={pillArt} kind="pills" close={done} />}
    </>
  );
}
export function CoinGain() {
  const { coins } = useWallet(), [gain, done] = useGain(coins, playCoins);
  return gain > 0 ? <GainBurst amount={gain} label="coins" art={coinArt} kind="coins" close={done} /> : null;
}
