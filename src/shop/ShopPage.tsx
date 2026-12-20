import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import "./shop-page.css";
import { Check, Coins, Lock } from "lucide-react";
import { Portrait } from "../avatar/Portrait";
import { loadLook, outfits, unlockedOutfits, type Outfit } from "../avatar/colors";
import { backgroundArt, backgrounds, buyCosmetic, frameArt, frames, owns, petArt, pets, useCosmetics, wear, type Background, type Frame, type Pet } from "./cosmetics";
import { Shop as DrinkShop } from "../missions/Drinks";
import { items, readItems, type Item } from "../battle/fight";
import { balance, WALLET_EVENT } from "../economy/wallet";
import { readSamples } from "../focus/samples";
import { buyHelper, helperPrices } from "./helpers";

// Owner art in public/shop, keyed with scripts/drink-art.py.
const colors: Record<Item, string> = { hint: "#ffcf5e", fifty: "#e8dcc0", shield: "#38a8ff", heart: "#ff5a7a" };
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
          const short = helperPrices[it.id] - wallet;
          return (
            <article key={it.id} className="drink-card" style={{ "--c": colors[it.id] } as CSSProperties}>
              <span className="drink-rarity">You have {bag[it.id]}</span>
              <img className="helper-icon" src={`./shop/${it.id}.webp`} alt="" />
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

// The student's head inside the worn frame, over the worn background. Also used by the header avatar.
export function FramedHead({ frame, background, children }: { frame: Frame | null; background?: Background | null; children?: ReactNode }) {
  return (
    <span className="framed-head" style={background ? { backgroundImage: `url(${backgroundArt(background)})` } : undefined}>
      {children ?? <Portrait className="avatar" crop="head" />}
      {frame && <img className="frame-art" src={frameArt(frame)} alt="" />}
    </span>
  );
}

// Header avatar wearing the student's frame.
export function WornFrame({ children }: { children: ReactNode }) {
  return <FramedHead frame={useCosmetics().frame}>{children}</FramedHead>;
}

// Avatar frames and profile backgrounds for coins; wear or take them off here.
function Cosmetics({ petsOnly = false }: { petsOnly?: boolean }) {
  const c = useCosmetics(), [wallet, setWallet] = useState(coins), [notice, setNotice] = useState("");
  useEffect(() => {
    const sync = () => setWallet(coins());
    addEventListener(WALLET_EVENT, sync);
    return () => removeEventListener(WALLET_EVENT, sync);
  }, []);
  function card<K extends "frame" | "background" | "pet">(kind: K, id: string, name: string, price: number, art: string) {
    const mine = owns(c, kind, id), on = c[kind] === id, short = price - wallet;
    const act = () => {
      if (mine) return wear(localStorage, kind, on ? null : id);
      setNotice(buyCosmetic(localStorage, kind, id) ? `${name} is yours and you are wearing it.` : `You need ${short.toLocaleString("en-US")} more coins for ${name}.`);
    };
    return (
      <article key={id} className={`cosmetic-card ${kind}${on ? " on" : ""}`}>
        <img src={art} alt="" loading="lazy" />
        <b>{name}</b>
        {mine
          ? <button className="shop-wear" aria-pressed={on} onClick={act}>{on ? <><Check /> Wearing</> : "Wear"}</button>
          : <button className="mp-claim" disabled={short > 0} onClick={act}>{short > 0 ? <Lock /> : <Coins />} {price.toLocaleString("en-US")}</button>}
      </article>
    );
  }
  return (
    <div className="drinks-page cosmetics">
      <div className="drink-head">
        {petsOnly
          ? <p className="mp-intro">Your pet sits next to the focus timer. It watches while you study, sleeps in your breaks and cheers when you finish a session.</p>
          : <div className="cosmetic-preview">
              <FramedHead frame={c.frame} background={c.background} />
              <p className="mp-intro">Frames go around your avatar at the top of every page. Backgrounds go behind your doctor on your student card.</p>
            </div>}
        <span className="pill-balance"><Coins />{wallet.toLocaleString("en-US")} coins</span>
      </div>
      {notice && <p className="shop-notice" role="status">{notice}</p>}
      {petsOnly ? (
        <div className="cosmetic-grid">{(Object.keys(pets) as Pet[]).map((p) => card("pet", p, pets[p].name, pets[p].price, petArt(p, "idle")))}</div>
      ) : <>
        <h3>Avatar frames</h3>
        <div className="cosmetic-grid">{(Object.keys(frames) as Frame[]).map((f) => card("frame", f, frames[f].name, frames[f].price, frameArt(f)))}</div>
        <h3>Profile backgrounds</h3>
        <div className="cosmetic-grid wide">{(Object.keys(backgrounds) as Background[]).map((b) => card("background", b, backgrounds[b].name, backgrounds[b].price, backgroundArt(b)))}</div>
      </>}
    </div>
  );
}

// Student skins: every outfit from src/avatar on the student's own doctor, with its lock state. Wearing happens in the Profile editor.
// shortcut: read-only until the owner picks the unlock rule (coins, XP or both).
function Skins() {
  const base = loadLook(localStorage);
  return (
    <div className="drinks-page">
      <p className="mp-intro">Every outfit your doctor can wear. The medical student outfit is free; the others unlock later.</p>
      <div className="cosmetic-grid skins">
        {(Object.keys(outfits) as Outfit[]).map((o) => {
          const open = unlockedOutfits.includes(o);
          return (
            <article key={o} className={`cosmetic-card skin${open ? " on" : ""}`}>
              <Portrait className="skin-art" look={{ ...base, outfit: o }} />
              <b>{outfits[o].label}</b>
              {open ? <a className="shop-wear" href="#profile"><Check /> Yours · wear in Profile</a> : <span className="shop-wear locked"><Lock /> Locked</span>}
            </article>
          );
        })}
      </div>
    </div>
  );
}

// Shop page: one tab per kind of goods. room is the study room shop once Study Rooms ship.
export default function ShopPage({ room }: { room?: ReactNode }) {
  const tabs = [["drinks", "Drinks"], ["helpers", "Battle helpers"], ["cosmetics", "Frames & backgrounds"], ["pets", "Pets"], ["skins", "Student skins"], ...(room ? [["room", "Study room"]] : [])] as const;
  const [tab, setTab] = useState<string>("drinks");
  return (
    <div className="shop-page">
      <div className="hs-tabs shop-tabs" role="tablist" aria-label="Shop">
        {tabs.map(([k, label]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{label}</button>)}
      </div>
      {tab === "drinks" ? <DrinkShop /> : tab === "helpers" ? <Helpers /> : tab === "cosmetics" ? <Cosmetics /> : tab === "pets" ? <Cosmetics key="pets" petsOnly /> : tab === "skins" ? <Skins /> : room}
    </div>
  );
}
