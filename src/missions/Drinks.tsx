import { useEffect, useState } from "react";
import { Coffee, CupSoda, Flame, Leaf, Zap, type LucideIcon } from "lucide-react";
import { drink, drinks, useWallet, type DrinkId } from "../wallet";
import { href } from "../navigation";
import { drops } from "./missions";
import { countdown } from "./useMissions";

// Boost drinks: placeholder icons until the drink art arrives (prompts in project files missions/DRINK_ART_PROMPTS.md).
const looks: Record<DrinkId, { icon: LucideIcon; rarity: string }> = {
  tea: { icon: Leaf, rarity: "Common" },
  coffee: { icon: Coffee, rarity: "Uncommon" },
  nescafe: { icon: CupSoda, rarity: "Rare" },
  redbull: { icon: Zap, rarity: "Epic" },
  monster: { icon: Flame, rarity: "Legendary" },
};
const ids = Object.keys(drinks) as DrinkId[];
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
export function DrinkIcon({ id }: { id: DrinkId }) {
  const Icon = looks[id].icon;
  return <span className={`drink-icon ${id}`}><Icon /></span>;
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
  const [note, setNote] = useState("");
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
      {note && <p className="claim-note" role="status">{note}</p>}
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
              <button className="mp-claim" disabled={!n || !!running} onClick={() => setNote(drink(localStorage, id) ? `${drinks[id].name}: ${effect(id)} started` : "")}>
                Drink
              </button>
            </article>
          );
        })}
      </div>
      <p className="avatar-note">One drink at a time. Boosts multiply XP from new right answers and coins from game wins; mission and achievement rewards stay as they are. Double XP from achievements does not add to a drink: the stronger one counts.</p>
    </div>
  );
}

// Shown after a set bonus drops a drink.
export function DrinkReveal({ id, close }: { id: DrinkId; close: () => void }) {
  const w = useWallet(), busy = !!w.drink && Date.now() < w.drink.until;
  return (
    <div className="drink-reveal" role="dialog" aria-modal="true" aria-label={`You won ${drinks[id].name}`}>
      <div className={`drink-reveal-card ${id}`}>
        <span className="drink-rays" aria-hidden="true" />
        <small className="drink-rarity">{looks[id].rarity} drink</small>
        <DrinkIcon id={id} />
        <h2>{drinks[id].name}</h2>
        <p>{effect(id)}</p>
        <div className="row drink-actions">
          <button className="mp-claim" disabled={busy} title={busy ? "Another drink is still running" : undefined} onClick={() => { drink(localStorage, id); close(); }}>Drink now</button>
          <button className="drink-keep" onClick={close} autoFocus>Keep in Inventory</button>
        </div>
      </div>
    </div>
  );
}
