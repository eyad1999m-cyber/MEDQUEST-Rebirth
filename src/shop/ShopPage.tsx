import { useContext, useEffect, useState, type CSSProperties, type ReactNode } from "react";
import "./shop-page.css";
import "./fonts.css";
import { Armchair, Check, Coins, CupSoda, Hospital, Image as ImageIcon, Lock, PawPrint, Shield, Shirt, Swords, Type } from "lucide-react";
import { CardContext } from "../cloud/card";
import { PillIcon } from "../missions/Drinks";
import { level, useWallet } from "../wallet";
import { Portrait } from "../avatar/Portrait";
import { loadLook, original, outfitsFor, outfitUnlocked, comingSoon, outfits, type Gender } from "../avatar/colors";
import { backgroundArt, backgrounds, buyCosmetic, buyOutfit, frameArt, frames, nameColors, nameFonts, nameStyle, outfitShop, owns, petArt, pets, starterWeapon, titles, useCosmetics, weapons, wear, type Background, type Frame, type NameColor, type NameFont, type Pet, type Rarity, type Title, type Weapon } from "./cosmetics";
import { Shop as DrinkShop } from "../missions/Drinks";
import { WeaponArt } from "../battle/WeaponArt";
import { items, readItems, type Item } from "../battle/fight";
import { balance, WALLET_EVENT } from "../economy/wallet";
import { readSamples } from "../focus/samples";
import { buyHelper, helperPrices } from "./helpers";
import { announce } from "../Prize";
import { gateLevel } from "../levels";
import { href, INVENTORY_TAB } from "../navigation";
import "../levels.css";
import { tr } from "../i18n";
import HospitalShop from "../hospital/HospitalShop";

// Owner art in public/shop, keyed with scripts/drink-art.py.
const colors: Record<Item, string> = { hint: "#ffcf5e", fifty: "#e8dcc0", shield: "#38a8ff", heart: "#ff5a7a" };
const coins = () => balance(localStorage, readSamples(localStorage));

// Battle helpers for coins; they wait in the battle bag until used in Monster Battle.
function Helpers() {
  const [bag, setBag] = useState(() => readItems(localStorage)), [wallet, setWallet] = useState(coins), [notice, setNotice] = useState(""), lvl = level(useWallet().xp);
  useEffect(() => {
    const sync = () => { setBag(readItems(localStorage)); setWallet(coins()); };
    addEventListener(WALLET_EVENT, sync);
    return () => removeEventListener(WALLET_EVENT, sync);
  }, []);
  function get(id: Item, name: string) {
    setNotice(buyHelper(localStorage, id) ? (announce({ kind: "helper", id, name }), `${name} added to your battle bag.`) : `You need ${(helperPrices[id] - coins()).toLocaleString("en-US")} more coins for ${name}.`);
    setBag(readItems(localStorage)); setWallet(coins());
  }
  return (
    <div className="drinks-page">
      <div className="drink-head">
        <p className="mp-intro">{tr("Spend coins on helpers for Monster Battle. Use them during a fight.")}</p>
        <span className="pill-balance"><Coins />{wallet.toLocaleString("en-US")} coins</span>
      </div>
      {notice && <p className="shop-notice" role="status">{notice}</p>}
      <div className="drink-grid">
        {items.map((it) => {
          const short = helperPrices[it.id] - wallet, need = gateLevel("helper", it.id), locked = lvl < need;
          return (
            <article key={it.id} className={"drink-card" + (locked ? " locked" : "")} style={{ "--c": colors[it.id] } as CSSProperties}>
              <span className="drink-rarity">You have {bag[it.id]}</span>
              <img decoding="async" className="helper-icon" src={`./shop/${it.id}.webp`} alt="" />
              <b>{it.name}</b>
              <small>{it.about}</small>
              <strong className="drink-count"><Coins /> {helperPrices[it.id]}</strong>
              <button className="mp-claim" disabled={locked || short > 0} onClick={() => get(it.id, it.name)}>{locked ? <><Lock />Level {need}</> : short > 0 ? <><Lock />{short.toLocaleString("en-US")} more coins</> : "Buy"}</button>
            </article>
          );
        })}
      </div>
      <a className="avatar-note" href="#monster-battle">{tr("Use them in Monster Battle")}</a>
    </div>
  );
}

// The student's head inside the worn frame, over the worn background. Also used by the header avatar.
export function FramedHead({ frame, background, children }: { frame: Frame | null; background?: Background | null; children?: ReactNode }) {
  return (
    <span className="framed-head" style={background ? { backgroundImage: `url(${backgroundArt(background)})` } : undefined}>
      {children ?? <Portrait className="avatar" crop="head" />}
      {frame && <img decoding="async" className="frame-art" src={frameArt(frame)} alt="" />}
    </span>
  );
}

// Header avatar wearing the student's frame.
export function WornFrame({ children }: { children: ReactNode }) {
  return <FramedHead frame={useCosmetics().frame}>{children}</FramedHead>;
}

type Wearable = "frame" | "background" | "pet" | "title" | "color" | "font" | "weapon";
// One shop card for anything you buy once and then wear or take off. A bought item is worn at once.
function useShelf() {
  const c = useCosmetics(), [wallet, setWallet] = useState(coins), [notice, setNotice] = useState(""), lvl = level(useWallet().xp);
  useEffect(() => {
    const sync = () => setWallet(coins());
    addEventListener(WALLET_EVENT, sync);
    return () => removeEventListener(WALLET_EVENT, sync);
  }, []);
  function card(kind: Wearable, id: string, name: string, price: number, art: ReactNode, rarity?: Rarity) {
    const mine = owns(c, kind, id), on = c[kind] === id, short = price - wallet, need = gateLevel(kind, id), locked = !mine && lvl < need;
    const act = () => {
      if (mine) return wear(localStorage, kind, on ? null : id);
      if (buyCosmetic(localStorage, kind, id, false)) { announce({ kind, id, name }); setNotice(`${name} is yours.`); }
      else setNotice(`You need ${short.toLocaleString("en-US")} more coins for ${name}.`);
    };
    return (
      <article key={id} className={`cosmetic-card ${kind}${on ? " on" : ""}${locked ? " locked" : ""}${rarity ? ` r-${rarity.toLowerCase()}` : ""}`}>
        {rarity && <span className="drink-rarity">{tr(rarity)}</span>}
        <div className="cosmetic-art">{art}</div>
        <b>{name}</b>
        {mine
          ? <a className="shop-wear" href={href("Inventory")} onClick={() => kind === "weapon" && sessionStorage.setItem(INVENTORY_TAB, "weapons")} title={tr("Wear or take it off in your Inventory")}>{on ? <><Check /> {tr(kind === "weapon" ? "Equipped" : "Wearing")}</> : "Owned"} · Inventory</a>
          : <button className="mp-claim" disabled={locked || short > 0} onClick={act}>{locked ? <><Lock /> Level {need}</> : <>{short > 0 ? <Lock /> : <Coins />} {price.toLocaleString("en-US")}</>}</button>}
      </article>
    );
  }
  return { c, card, notice };
}
const img = (src: string) => <img decoding="async" src={src} alt="" loading="lazy" />;

// Avatar frames and profile backgrounds for coins; wear or take them off here.
function Looks() {
  const { c, card, notice } = useShelf();
  return (
    <div className="drinks-page cosmetics">
      <div className="cosmetic-preview">
        <FramedHead frame={c.frame} background={c.background} />
        <p className="mp-intro">{tr("Frames go around your avatar at the top of every page. Backgrounds go behind your doctor on your student card.")}</p>
      </div>
      {notice && <p className="shop-notice" role="status">{notice}</p>}
      <h3>{tr("Avatar frames")}</h3>
      <div className="cosmetic-grid">{(Object.keys(frames) as Frame[]).map((f) => card("frame", f, frames[f].name, frames[f].price, img(frameArt(f))))}</div>
      <h3>{tr("Profile backgrounds")}</h3>
      <div className="cosmetic-grid wide">{(Object.keys(backgrounds) as Background[]).map((b) => card("background", b, backgrounds[b].name, backgrounds[b].price, img(backgroundArt(b))))}</div>
    </div>
  );
}

function Pets() {
  const { card, notice } = useShelf();
  return (
    <div className="drinks-page">
      <p className="mp-intro">{tr("Your pet sits next to the focus timer. It watches while you study, sleeps in your breaks and cheers when you finish a session.")}</p>
      {notice && <p className="shop-notice" role="status">{notice}</p>}
      <div className="cosmetic-grid">{(Object.keys(pets) as Pet[]).map((p) => card("pet", p, pets[p].name, pets[p].price, img(petArt(p, "idle"))))}</div>
    </div>
  );
}

function Weapons() {
  const { c, card, notice } = useShelf();
  return (
    <div className="drinks-page">
      <p className="mp-intro">{tr("Weapons change how your doctor attacks in Monster Battle: the weapon, the shot and the sound. Every weapon hits as hard.")}</p>
      {notice && <p className="shop-notice" role="status">{notice}</p>}
      <div className="cosmetic-grid skins">
        <article className={`cosmetic-card weapon r-common${c.weapon ? "" : " on"}`}>
          <span className="drink-rarity">{tr(starterWeapon.rarity)}</span>
          <div className="cosmetic-art"><WeaponArt id="pen" /></div>
          <b>{starterWeapon.name}</b>
          <a className="shop-wear" href={href("Inventory")} onClick={() => sessionStorage.setItem(INVENTORY_TAB, "weapons")}>{c.weapon ? tr("Free") : <><Check /> {tr("Equipped")}</>} · Inventory</a>
        </article>
        {(Object.keys(weapons) as Weapon[]).map((w) => card("weapon", w, weapons[w].name, weapons[w].price, <WeaponArt id={w} />, weapons[w].rarity))}
      </div>
      <a className="avatar-note" href="#monster-battle">{tr("Use them in Monster Battle")}</a>
    </div>
  );
}

// Titles under your name, name colors and name fonts. They show on your student card.
function Names() {
  const { c, card, notice } = useShelf(), name = useContext(CardContext)?.card?.full_name ?? tr("Your name");
  const sample = (style: CSSProperties) => <span className="name-sample" style={style}>{name}</span>;
  return (
    <div className="drinks-page">
      <div className="name-preview">
        <small>{tr("Your name on your student card")}</small>
        <strong className="name-styled" style={nameStyle(c)}>{name}</strong>
        {c.title && <em>{titles[c.title].name}</em>}
      </div>
      {notice && <p className="shop-notice" role="status">{notice}</p>}
      <h3>{tr("Titles under your name")}</h3>
      <div className="cosmetic-grid">{(Object.keys(titles) as Title[]).map((t) => card("title", t, titles[t].name, titles[t].price, <span className="title-sample">{titles[t].name}</span>))}</div>
      <h3>{tr("Name colors")}</h3>
      <div className="cosmetic-grid">{(Object.keys(nameColors) as NameColor[]).map((k) => card("color", k, nameColors[k].name, nameColors[k].price, sample(nameStyle({ ...c, color: k, font: null }))))}</div>
      <h3>{tr("Name fonts")}</h3>
      <div className="cosmetic-grid">
        <article className={`cosmetic-card font${c.font ? "" : " on"}`}>
          <div className="cosmetic-art">{sample({})}</div>
          <b>{tr("Original font")}</b>
          <button className="shop-wear" aria-pressed={!c.font} onClick={() => wear(localStorage, "font", null)}>{c.font ? "Use" : <><Check /> {tr("Wearing")}</>}</button>
        </article>{(Object.keys(nameFonts) as NameFont[]).map((k) => card("font", k, nameFonts[k].name, nameFonts[k].price, sample({ fontFamily: nameFonts[k].family })))}</div>
    </div>
  );
}

// Student skins: every outfit on the student's own doctor. Free ones are yours; the others need a level and coins.
function Skins() {
  const base = loadLook(localStorage), other: Gender = base.gender === "female" ? "male" : "female", w = useWallet(), lvl = level(w.xp), [wallet, setWallet] = useState(coins), [notice, setNotice] = useState(""), [, redraw] = useState(0);
  useEffect(() => {
    const sync = () => { setWallet(coins()); redraw((n) => n + 1); };
    addEventListener(WALLET_EVENT, sync);
    return () => removeEventListener(WALLET_EVENT, sync);
  }, []);
  return (
    <div className="drinks-page">
      <p className="mp-intro">Your level is {lvl}. Each outfit opens at a level, then you buy it with coins and wear it from your Inventory.</p>
      {notice && <p className="shop-notice" role="status">{notice}</p>}
      <div className="cosmetic-grid skins">
        {outfitsFor(base.gender).map((o) => {
          const open = outfitUnlocked(localStorage, o), rule = outfitShop[o];
          return (
            <article key={o} className={`cosmetic-card skin${open ? " on" : ""}`}>
              <Portrait className="skin-art" look={{ ...base, outfit: o }} />
              <b>{outfits[o].label}</b>
              {comingSoon.includes(o) ? <span className="shop-wear locked" title={tr("For next update")}><Lock /> {tr("Soon")}</span>
                : open ? <a className="shop-wear" href={href("Inventory")}><Check /> {tr("Yours · wear in Inventory")}</a>
                : rule && lvl < rule.level ? <span className="shop-wear locked"><Lock /> Level {rule.level}</span>
                : rule ? <button className="mp-claim" disabled={wallet < rule.price} onClick={() => setNotice(buyOutfit(localStorage, o) ? (announce({ kind: "outfit", id: o, name: outfits[o].label }), `${outfits[o].label} is yours.`) : `You need ${(rule.price - wallet).toLocaleString("en-US")} more coins.`)}>{wallet < rule.price ? <Lock /> : <Coins />} {rule.price.toLocaleString("en-US")}</button>
                : <span className="shop-wear locked"><Lock /> {tr("Locked")}</span>}
              {rule && !comingSoon.includes(o) && !open && lvl < rule.level && <small className="skin-price"><Coins /> {rule.price.toLocaleString("en-US")}</small>}
            </article>
          );
        })}
      </div>
      <h3>{tr(other === "female" ? "Women's skins" : "Men's skins")}</h3>
      <p className="mp-intro">{tr(other === "female" ? "Look only: these are for women students." : "Look only: these are for men students.")}</p>
      <div className="cosmetic-grid skins">
        {outfitsFor(other).map((o) => (
          <article key={o} className="cosmetic-card skin">
            <Portrait className="skin-art" look={{ ...original, gender: other, outfit: o }} />
            <b>{outfits[o].label}</b>
            {comingSoon.includes(o) ? <span className="shop-wear locked" title={tr("For next update")}><Lock /> {tr("Soon")}</span> : <span className="shop-wear locked"><Lock /> {tr(other === "female" ? "Women only" : "Men only")}</span>}
          </article>
        ))}
      </div>
    </div>
  );
}

export const SHOP_TAB = "medquest:shoptab";
const tabs = [
  ["drinks", "Drinks", CupSoda], ["weapons", "Weapons", Swords], ["helpers", "Battle helpers", Shield], ["looks", "Frames & backgrounds", ImageIcon],
  ["pets", "Pets", PawPrint], ["skins", "Student skins", Shirt], ["names", "Names", Type], ["hospital", "Hospital", Hospital],
] as const;
// Shop page: a hero with your balances, then one tab per kind of goods. room is the study room shop once Study Rooms ship.
export default function ShopPage({ room }: { room?: ReactNode }) {
  // The level road opens a tab by name: a stored pick when the Shop mounts, an event when it is already open.
  const [tab, setTab] = useState<string>(() => { const t = sessionStorage.getItem(SHOP_TAB); sessionStorage.removeItem(SHOP_TAB); return t ?? "drinks"; }), w = useWallet(), [wallet, setWallet] = useState(coins);
  useEffect(() => {
    const open = (e: Event) => { setTab((e as CustomEvent<string>).detail); sessionStorage.removeItem(SHOP_TAB); };
    addEventListener(SHOP_TAB, open);
    return () => removeEventListener(SHOP_TAB, open);
  }, []);
  useEffect(() => {
    const sync = () => setWallet(coins());
    addEventListener(WALLET_EVENT, sync);
    return () => removeEventListener(WALLET_EVENT, sync);
  }, []);
  return (
    <div className="shop-page">
      <section className="shop-hero-bar">
        <div><small>{tr("MEDQUEST Store")}</small><h2>{tr("Spend what you earn")}</h2><p>{tr("Coins come from studying and games. Pills come from achievement stars.")}</p></div>
        <div className="shop-balances"><span><Coins />{wallet.toLocaleString("en-US")}<small>{tr("coins")}</small></span><span><PillIcon />{w.pills}<small>{tr("pills")}</small></span></div>
      </section>
      <div className="shop-tabs" role="tablist" aria-label={tr("Shop")}>
        {tabs.map(([k, label, Icon]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}><Icon />{tr(label)}</button>)}
        {room && <button role="tab" aria-selected={tab === "room"} onClick={() => setTab("room")}><Armchair />{tr("Study room")}</button>}
      </div>
      {tab === "drinks" ? <DrinkShop /> : tab === "helpers" ? <Helpers /> : tab === "weapons" ? <Weapons /> : tab === "looks" ? <Looks /> : tab === "pets" ? <Pets /> : tab === "skins" ? <Skins /> : tab === "names" ? <Names /> : tab === "hospital" ? <HospitalShop /> : room}
    </div>
  );
}
