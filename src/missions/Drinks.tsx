import { useEffect, useState, type CSSProperties } from "react";
import { Coffee, CupSoda, Flame, Leaf, Zap, type LucideIcon } from "lucide-react";
import { drink, drinks, grant, useWallet, type DrinkId } from "../wallet";
import { playDrink, playReveal } from "../battle/sfx";
import { href } from "../navigation";
import { drops } from "./missions";
import { countdown } from "./useMissions";

// Boost drinks. Icons stand in if a drink picture fails to load.
const looks: Record<DrinkId, { icon: LucideIcon; rarity: string }> = {
  tea: { icon: Leaf, rarity: "Common" },
  coffee: { icon: Coffee, rarity: "Uncommon" },
  nescafe: { icon: CupSoda, rarity: "Rare" },
  redbull: { icon: Zap, rarity: "Epic" },
  monster: { icon: Flame, rarity: "Legendary" },
};
const ids = Object.keys(drinks) as DrinkId[];
const testTools = import.meta.env.DEV || import.meta.env.MODE === "preview";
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
  return <span className={`drink-icon ${id}${broken ? "" : " has-art"}`}>{broken ? <Icon /> : <img src={art(id)} alt="" onError={() => setBroken(true)} />}</span>;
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
  const start = (id: DrinkId) => { if (drink(localStorage, id)) setUsing(id); };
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
export default function Inventory() {
  const w = useWallet(), now = useNow(), running = w.drink && now < w.drink.until ? w.drink : null;
  const sip = useDrinking(), [reveal, setReveal] = useState<DrinkId | null>(null);
  return (
    <div className="drinks-page">
      <p className="mp-intro">Finish every daily or weekly mission to win a drink. Drink it when you are ready to study: the boost starts right away.</p>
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
                Drink
              </button>
            </article>
          );
        })}
      </div>
      {testTools && (
        <section className="drink-test">
          <b>Test tools (preview only)</b>
          <div className="row">
            <button className="drink-keep" onClick={() => ids.forEach((id) => grant(localStorage, { xp: 0, coins: 0, drink: id }))}>+1 of every drink</button>
            <button className="drink-keep" disabled={!running} onClick={() => { const x = JSON.parse(localStorage.getItem("medquest.rewards.v1") ?? "{}"); x.drink = null; localStorage.setItem("medquest.rewards.v1", JSON.stringify(x)); dispatchEvent(new Event("medquest:wallet")); }}>End the running drink</button>
          </div>
          <div className="row">
            <small>Win a drink:</small>
            {ids.map((id) => <button key={id} className={`drink-keep ${id}`} onClick={() => { grant(localStorage, { xp: 0, coins: 0, drink: id }); setReveal(id); }}>{drinks[id].name}</button>)}
          </div>
        </section>
      )}
      {reveal && <DrinkReveal id={reveal} close={() => setReveal(null)} />}
      {sip.overlay}
      <p className="avatar-note">One drink at a time. Boosts multiply XP from new right answers and coins from game wins; mission and achievement rewards stay as they are. Double XP from achievements does not add to a drink: the stronger one counts.</p>
    </div>
  );
}

// Shown after a set bonus drops a drink. The drink is already in the Inventory; "Drink now" uses it.
export function DrinkReveal({ id, close }: { id: DrinkId; close: () => void }) {
  const w = useWallet(), busy = !!w.drink && Date.now() < w.drink.until, sip = useDrinking(close);
  useEffect(() => playReveal(id), [id]);
  if (sip.overlay) return sip.overlay;
  return (
    <div className="drink-reveal" role="dialog" aria-modal="true" aria-label={`You won ${drinks[id].name}`}>
      <div className={`drink-reveal-card ${id}`}>
        <span className="drink-rays" aria-hidden="true" />
        <small className="drink-rarity">{looks[id].rarity} drink</small>
        <DrinkIcon id={id} />
        <h2>{drinks[id].name}</h2>
        <p>{effect(id)}</p>
        <div className="row drink-actions">
          <button className="mp-claim" disabled={busy} title={busy ? "Another drink is still running" : undefined} onClick={() => sip.start(id)}>Drink now</button>
          <button className="drink-keep" onClick={close} autoFocus>Keep in Inventory</button>
        </div>
      </div>
    </div>
  );
}
