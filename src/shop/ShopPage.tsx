import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import "./shop-page.css";
import { Coins, Heart, Lightbulb, Lock, Scissors, Shield } from "lucide-react";
import { Shop as DrinkShop } from "../missions/Drinks";
import { items, readItems, type Item } from "../battle/fight";
import { balance, WALLET_EVENT } from "../economy/wallet";
import { readSamples } from "../focus/samples";
import { buyHelper, helperPrices } from "./helpers";

const looks: Record<Item, { icon: typeof Heart; color: string }> = {
  hint: { icon: Lightbulb, color: "#ffcf5e" }, fifty: { icon: Scissors, color: "#38dfef" },
  shield: { icon: Shield, color: "#8f7bff" }, heart: { icon: Heart, color: "#ff5a7a" },
};
const coins = () => balance(localStorage, readSamples(localStorage));

// Battle helpers for coins; they wait in the battle bag until used in Monster Battle.
function Helpers() {
  const [bag, setBag] = useState(() => readItems(localStorage)), [wallet, setWallet] = useState(coins), [notice, setNotice] = useState("");
  useEffect(() => {
    const sync = () => { setBag(readItems(localStorage)); setWallet(coins()); };
    addEventListener(WALLET_EVENT, sync);
    return () => removeEventListener(WALLET_EVENT, sync);
  }, []);
  function get(id: Item, name: string) {
    setNotice(buyHelper(localStorage, id) ? `${name} added to your battle bag.` : `You need ${(helperPrices[id] - coins()).toLocaleString("en-US")} more coins for ${name}.`);
    setBag(readItems(localStorage)); setWallet(coins());
  }
  return (
    <div className="drinks-page">
      <div className="drink-head">
        <p className="mp-intro">Spend coins on helpers for Monster Battle. Use them during a fight.</p>
        <span className="pill-balance"><Coins />{wallet.toLocaleString("en-US")} coins</span>
      </div>
      {notice && <p className="shop-notice" role="status">{notice}</p>}
      <div className="drink-grid">
        {items.map((it) => {
          const Icon = looks[it.id].icon, short = helperPrices[it.id] - wallet;
          return (
            <article key={it.id} className="drink-card" style={{ "--c": looks[it.id].color } as CSSProperties}>
              <span className="drink-rarity">You have {bag[it.id]}</span>
              <span className="helper-icon"><Icon /></span>
              <b>{it.name}</b>
              <small>{it.about}</small>
              <strong className="drink-count"><Coins /> {helperPrices[it.id]}</strong>
              <button className="mp-claim" disabled={short > 0} onClick={() => get(it.id, it.name)}>{short > 0 ? <><Lock />{short.toLocaleString("en-US")} more coins</> : "Buy"}</button>
            </article>
          );
        })}
      </div>
      <a className="avatar-note" href="#monster-battle">Use them in Monster Battle</a>
    </div>
  );
}

// Shop page: one tab per kind of goods. room is the study room shop once Study Rooms ship.
export default function ShopPage({ room }: { room?: ReactNode }) {
  const tabs = [["drinks", "Drinks"], ["helpers", "Battle helpers"], ...(room ? [["room", "Study room"]] : [])] as const;
  const [tab, setTab] = useState<string>("drinks");
  return (
    <div className="shop-page">
      <div className="hs-tabs shop-tabs" role="tablist" aria-label="Shop">
        {tabs.map(([k, label]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{label}</button>)}
      </div>
      {tab === "drinks" ? <DrinkShop /> : tab === "helpers" ? <Helpers /> : room}
    </div>
  );
}
