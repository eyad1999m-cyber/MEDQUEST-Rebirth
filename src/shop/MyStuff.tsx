import { useContext, type CSSProperties, type ReactNode } from "react";
import { Check, Lock } from "lucide-react";
import { CardContext } from "../cloud/card";
import { loadLook, LOOK_EVENT, outfits, outfitsFor, outfitUnlocked, comingSoon, playerLook, saveLook, type Outfit } from "../avatar/colors";
import { Portrait } from "../avatar/Portrait";
import { WeaponArt } from "../battle/WeaponArt";
import { items, readItems } from "../battle/fight";
import { backgroundArt, backgrounds, frameArt, frames, nameColors, nameFonts, nameStyle, owns, petArt, pets, titles, useCosmetics, weaponInfo, weapons, wear, type Background, type Frame, type NameColor, type NameFont, type Pet, type Title, type Weapon } from "./cosmetics";
import { href } from "../navigation";
import "./shop-page.css";
import { tr } from "../i18n";

type Kind = "frame" | "background" | "pet" | "title" | "color" | "font";
const img = (src: string) => <img decoding="async" src={src} alt="" loading="lazy" />;

// Everything bought in the Shop, kept here: wear it, take it off, or switch it. The Shop only sells.
export default function MyStuff({ tab }: { tab: "weapons" | "helpers" | "looks" | "pets" | "skins" | "names" }) {
  const c = useCosmetics(), account = useContext(CardContext), bag = readItems(localStorage), name = account?.card?.full_name ?? tr("Your name");
  const sample = (style: CSSProperties) => <span className="name-sample" style={style}>{name}</span>;
  const look = playerLook(account?.card);
  function skin(o: Outfit) {
    const next = { ...loadLook(localStorage), ...look, outfit: o };
    saveLook(localStorage, next);
    account?.saveAvatar(next); // the account's saved doctor wins over this browser's copy
    dispatchEvent(new Event(LOOK_EVENT));
  }
  function group<K extends Kind>(title: string, kind: K, ids: string[], art: (id: string) => ReactNode, label: (id: string) => string) {
    const mine = ids.filter((id) => owns(c, kind, id));
    return (
      <>
        <h3>{title}</h3>
        {mine.length === 0 ? <p className="mp-intro">{tr("Nothing yet.")} <a href={href("Shop")}>{tr("Visit the Shop")}</a></p> : (
          <div className="cosmetic-grid">
            {mine.map((id) => {
              const on = c[kind] === id;
              return (
                <article key={id} className={`cosmetic-card ${kind}${on ? " on" : ""}`}>
                  <div className="cosmetic-art">{art(id)}</div>
                  <b>{label(id)}</b>
                  <button className="shop-wear" aria-pressed={on} onClick={() => wear(localStorage, kind, on ? null : id)}>{on ? <><Check /> {tr("Wearing · take off")}</> : "Wear"}</button>
                </article>
              );
            })}
          </div>
        )}
      </>
    );
  }
  const owned = outfitsFor(look.gender).filter((o) => outfitUnlocked(localStorage, o));
  return (
    <section className="my-stuff drinks-page">
      {tab === "weapons" && <>
        <p className="mp-intro">{tr("Pick the weapon your doctor holds in Monster Battle.")} <a href={href("Shop")}>{tr("Get more in the Shop")}</a></p>
        <div className="cosmetic-grid">
          {(["pen", ...(Object.keys(weapons) as Weapon[]).filter((w) => owns(c, "weapon", w))] as const).map((w) => {
            const on = (c.weapon ?? "pen") === w, { name: label, rarity } = weaponInfo(w);
            return (
              <article key={w} className={`cosmetic-card weapon r-${rarity.toLowerCase()}${on ? " on" : ""}`}>
                <span className="drink-rarity">{tr(rarity)}</span>
                <div className="cosmetic-art"><WeaponArt id={w} /></div>
                <b>{label}</b>
                <button className="shop-wear" aria-pressed={on} disabled={on} onClick={() => wear(localStorage, "weapon", w === "pen" ? null : w)}>{on ? <><Check /> {tr("Equipped")}</> : tr("Equip")}</button>
              </article>
            );
          })}
        </div>
      </>}
      {tab === "helpers" && <>
        <p className="mp-intro">{tr("Battle helpers wait in your bag until you use them in Monster Battle. Get more in the Shop.")}</p>
        <div className="cosmetic-grid">
          {items.map((it) => <article key={it.id} className="cosmetic-card"><div className="cosmetic-art">{img(`./shop/${it.id}.webp`)}</div><b>{it.name} × {bag[it.id]}</b><small>{tr("Used in Monster Battle")}</small></article>)}
        </div>
      </>}
      {tab === "skins" && <>
        <p className="mp-intro">{tr("Pick the outfit your doctor wears everywhere.")}</p>
        <div className="cosmetic-grid">
          {owned.map((o) => {
            const on = look.outfit === o;
            return (
              <article key={o} className={`cosmetic-card skin${on ? " on" : ""}`}>
                <div className="cosmetic-art"><Portrait className="skin-art" look={{ ...look, outfit: o }} /></div>
                <b>{outfits[o].label}</b>
                <button className="shop-wear" aria-pressed={on} disabled={on} onClick={() => skin(o)}>{on ? <><Check /> {tr("Wearing")}</> : "Wear"}</button>
              </article>
            );
          })}
          {outfitsFor(look.gender).filter((o) => comingSoon.includes(o)).map((o) => (
            <article key={o} className="cosmetic-card skin">
              <div className="cosmetic-art"><Portrait className="skin-art" look={{ ...look, outfit: o }} /></div>
              <b>{outfits[o].label}</b>
              <span className="shop-wear locked" title={tr("For next update")}><Lock /> {tr("Soon")}</span>
            </article>
          ))}
        </div>
      </>}
      {tab === "looks" && <>
        {group("Avatar frames", "frame", Object.keys(frames), (id) => img(frameArt(id as Frame)), (id) => frames[id as Frame].name)}
        {group("Profile backgrounds", "background", Object.keys(backgrounds), (id) => img(backgroundArt(id as Background)), (id) => backgrounds[id as Background].name)}
      </>}
      {tab === "pets" && group("Pets", "pet", Object.keys(pets), (id) => img(petArt(id as Pet, "idle")), (id) => pets[id as Pet].name)}
      {tab === "names" && <>
        {group("Titles", "title", Object.keys(titles), (id) => <span className="title-sample">{titles[id as Title].name}</span>, (id) => titles[id as Title].name)}
        {group("Name colors", "color", Object.keys(nameColors), (id) => sample(nameStyle({ ...c, color: id as NameColor, font: null })), (id) => nameColors[id as NameColor].name)}
        {group("Name fonts", "font", Object.keys(nameFonts), (id) => sample({ fontFamily: nameFonts[id as NameFont].family }), (id) => nameFonts[id as NameFont].name)}
      </>}
    </section>
  );
}
