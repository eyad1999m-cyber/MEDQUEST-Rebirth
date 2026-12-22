import { useEffect, useState } from "react";
import { bump } from "../achievements/engine.ts";
import { spend, WALLET_EVENT } from "../economy/wallet.ts";
import { readSamples } from "../focus/samples.ts";
import { level, readWallet, unlocked } from "../wallet.ts";
import { comingSoon, type Outfit } from "../avatar/colors.ts";

// Avatar frames and profile backgrounds: owner art in public/shop (frames keyed from magenta), bought with coins, one of each worn.
// shortcut: prices are a first guess until the owner sets the economy; owned items live on this device until the server wallet phase.
export const frames = {
  bronze: { name: "Bronze ring", price: 150 }, silver: { name: "Silver ring", price: 300 },
  stethoscope: { name: "Stethoscope", price: 400 }, laurel: { name: "Laurel wreath", price: 500 },
  gold: { name: "Royal gold", price: 700 }, neon: { name: "Neon pulse", price: 900 },
  fire: { name: "On fire", price: 1200 }, diamond: { name: "Diamond", price: 1800 },
} as const;
export const backgrounds = {
  campus: { name: "Spring campus", price: 400 }, cabin: { name: "Snowy cabin", price: 500 },
  rooftop: { name: "Cairo rooftop", price: 600 }, hospital: { name: "Night hospital", price: 700 },
  underwater: { name: "Ocean lab", price: 900 }, galaxy: { name: "Galaxy", price: 1000 },
} as const;
// Pets keep you company beside the focus timer: idle and blinking while you study, asleep in breaks, happy when a session ends.
export const pets = {
  chick: { name: "Nurse chick", price: 600 }, slime: { name: "Slime buddy", price: 700 },
  whitecat: { name: "Snow kitten", price: 800 }, heart: { name: "Little heart", price: 900 },
  jellyfish: { name: "Glow jelly", price: 1000 }, orangecat: { name: "Dr. Tabby", price: 1200 },
  dog: { name: "Dr. Pup", price: 1400 }, owl: { name: "Professor owl", price: 1800 },
} as const;
// Monster Battle weapons: looks only, every weapon hits as hard. The pen is free and is what you hold when none is equipped.
export type Rarity = "Common" | "Uncommon" | "Rare" | "Epic" | "Legendary";
export const starterWeapon = { name: "Glow pen", rarity: "Common" as Rarity };
export const weapons = {
  hammer: { name: "Reflex hammer", price: 500, rarity: "Common" }, syringe: { name: "Syringe launcher", price: 1200, rarity: "Uncommon" },
  stethoscope: { name: "Sonic stethoscope", price: 1800, rarity: "Uncommon" },
  saline: { name: "Saline bag", price: 2500, rarity: "Rare" }, scalpel: { name: "Scalpel", price: 4000, rarity: "Rare" },
  blood: { name: "Blood bag", price: 7000, rarity: "Epic" }, defibrillator: { name: "Defibrillator", price: 12000, rarity: "Legendary" },
} as const satisfies Record<string, { name: string; price: number; rarity: Rarity }>;
export type Weapon = keyof typeof weapons;
export type AnyWeapon = "pen" | Weapon;
export const weaponInfo = (id: AnyWeapon): { name: string; rarity: Rarity } => (id === "pen" ? starterWeapon : weapons[id]);
export type Pet = keyof typeof pets;
export type Mood = "idle" | "blink" | "happy" | "sleep";
export const petArt = (id: Pet, mood: Mood) => `./shop/pets/${id}-${mood}.webp`;
// Name styling shown on the student card: a title under the name, a name color and a name font.
// Without a font bought and worn, the name keeps the card's original font. Poster, Elegant and Handwritten are the premium ones.
// Fonts are bundled (src/shop/fonts.css), so they look the same on every phone and computer.
export const titles = {
  rookie: { name: "Rookie Doctor", price: 100 }, owl: { name: "Night Owl", price: 250 }, caffeine: { name: "Caffeine Powered", price: 300 },
  ace: { name: "Anatomy Ace", price: 600 }, bluecode: { name: "Code Blue", price: 800 }, surgeon: { name: "The Surgeon", price: 1200 },
  top: { name: "Top of the Class", price: 1800 }, legend: { name: "Living Legend", price: 3000 },
} as const;
const solid = (c: string) => `linear-gradient(${c}, ${c})`;
export const nameColors = {
  cyan: { name: "Cyan", price: 150, css: solid("#38dfef") }, rose: { name: "Rose", price: 150, css: solid("#ff7aa8") },
  emerald: { name: "Emerald", price: 200, css: solid("#37e08f") }, gold: { name: "Gold", price: 400, css: solid("#ffcf5e") },
  violet: { name: "Violet", price: 400, css: solid("#a78bff") },
  sunset: { name: "Sunset", price: 900, css: "linear-gradient(90deg, #ff8a3d, #ff4f8b)" },
  aurora: { name: "Aurora", price: 1200, css: "linear-gradient(90deg, #38dfef, #8f7bff, #ff7ad9)" },
  molten: { name: "Molten gold", price: 1800, css: "linear-gradient(90deg, #ffe49a, #ffb02e, #ff7a1a)" },
} as const;
export const nameFonts = {
  serif: { name: "Classic serif", price: 250, family: "Lora, Georgia, serif" },
  mono: { name: "Typewriter", price: 300, family: "'Courier Prime', 'Courier New', monospace" },
  rounded: { name: "Friendly", price: 350, family: "Nunito, 'Trebuchet MS', sans-serif" },
  impact: { name: "Poster", price: 1000, family: "Anton, Impact, sans-serif" },
  elegant: { name: "Elegant", price: 1600, family: "'Playfair Display', Georgia, serif" },
  script: { name: "Handwritten", price: 2400, family: "Pacifico, 'Brush Script MT', cursive" },
} as const;
export type Title = keyof typeof titles;
export type NameColor = keyof typeof nameColors;
export type NameFont = keyof typeof nameFonts;
// Student skins: bought with coins once the student reaches the level. Medical student is free from level 1 (src/avatar/colors.ts).
// shortcut: prices are a first guess until the owner sets the economy.
export const outfitShop: Partial<Record<Outfit, { level: number; price: number }>> = {
  resident: { level: 15, price: 2000 }, navy: { level: 25, price: 3500 }, blue: { level: 30, price: 4500 }, surgeon: { level: 40, price: 6000 },
  burgundy: { level: 35, price: 5000 }, emergency: { level: 50, price: 8000 }, researcher: { level: 60, price: 10000 }, legendary: { level: 80, price: 15000 },
};
export type Frame = keyof typeof frames;
export type Background = keyof typeof backgrounds;
type Kind = "frame" | "background" | "pet" | "title" | "color" | "font" | "weapon" | "outfit";
export type Worn = Exclude<Kind, "outfit">;
export type Cosmetics = { owned: string[]; frame: Frame | null; background: Background | null; pet: Pet | null; title: Title | null; color: NameColor | null; font: NameFont | null; weapon: Weapon | null };

const key = "medquest.cosmetics.v1";
const catalogs: Record<Kind, Record<string, { price: number }>> = { frame: frames, background: backgrounds, pet: pets, title: titles, color: nameColors, font: nameFonts, weapon: weapons, outfit: outfitShop as Record<string, { price: number }> };
const catalog = (kind: Kind) => catalogs[kind];
export const frameArt = (id: Frame) => `./shop/frames/${id}.webp`;
export const backgroundArt = (id: Background) => `./shop/backgrounds/${id}.webp`;
/** The background another student wears, sent with their doctor as avatar.bg (shown to everyone who sees the doctor). */
export function sharedBackground(avatar: unknown) {
  const id = (avatar as { bg?: unknown } | null)?.bg;
  return typeof id === "string" && Object.hasOwn(backgrounds, id) ? { background: `url(${backgroundArt(id as Background)}) center / cover` } : undefined;
}
// Ids are stored as "frame:gold" so a frame and a background can never clash.
const tag = (kind: Kind, id: string) => `${kind}:${id}`;

export function readCosmetics(s: Pick<Storage, "getItem">): Cosmetics {
  let d: Partial<Cosmetics> | null = null;
  try { d = JSON.parse(s.getItem(key) ?? "null"); } catch { /* damaged record: start again */ }
  const owned = (Array.isArray(d?.owned) ? d.owned : []).filter((t): t is string => typeof t === "string" && (Object.keys(catalogs) as Kind[]).some((k) => Object.keys(catalogs[k]).some((id) => tag(k, id) === t)));
  const worn = <T extends string>(kind: Kind, id: unknown) => (typeof id === "string" && owned.includes(tag(kind, id)) ? id as T : null);
  return { owned, frame: worn<Frame>("frame", d?.frame), background: worn<Background>("background", d?.background), pet: worn<Pet>("pet", d?.pet),
    title: worn<Title>("title", d?.title), color: worn<NameColor>("color", d?.color), font: worn<NameFont>("font", d?.font), weapon: worn<Weapon>("weapon", d?.weapon) };
}
function save(s: Storage, c: Cosmetics) {
  s.setItem(key, JSON.stringify(c));
  if (typeof window !== "undefined") window.dispatchEvent(new Event(WALLET_EVENT));
}
export const owns = (c: Cosmetics, kind: Kind, id: string) => c.owned.includes(tag(kind, id));

// Pays and wears it at once (the Shop passes wearNow = false and lets the prize card ask); false when already owned, unknown, or coins are short.
function pay(s: Storage, kind: Kind, id: string, wearNow = true) {
  const c = readCosmetics(s), item = Object.hasOwn(catalog(kind), id) ? catalog(kind)[id] : null;
  if (!item || owns(c, kind, id) || !unlocked(s, kind, id) || !spend(s, readSamples(s), item.price)) return false;
  save(s, { ...readCosmetics(s), owned: [...c.owned, tag(kind, id)], ...(kind === "outfit" || !wearNow ? {} : { [kind]: id }) });
  bump(s, "shop.bought");
  return true;
}
export const buyCosmetic = (s: Storage, kind: Worn, id: string, wearNow = true) => pay(s, kind, id, wearNow);
// Skins also need the level; the outfit is then worn from the Profile editor.
export function buyOutfit(s: Storage, id: string) {
  const need = Object.hasOwn(outfitShop, id) ? outfitShop[id as Outfit] : null;
  return !!need && !comingSoon.includes(id as Outfit) && level(readWallet(s).xp) >= need.level && pay(s, "outfit", id);
}
// Wears an owned item, or takes it off with null.
export function wear(s: Storage, kind: Worn, id: string | null) {
  const c = readCosmetics(s);
  if (id !== null && !owns(c, kind, id)) return false;
  save(s, { ...c, [kind]: id });
  return true;
}
// Inline style for the student's name in their chosen color and font.
export const nameStyle = (c: Cosmetics) => ({
  ...(c.color ? { backgroundImage: nameColors[c.color].css, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" } : {}),
  ...(c.font ? { fontFamily: nameFonts[c.font].family } : {}),
});
export function useCosmetics() {
  const [c, set] = useState(() => readCosmetics(localStorage));
  useEffect(() => {
    const sync = () => set(readCosmetics(localStorage));
    addEventListener(WALLET_EVENT, sync); addEventListener("storage", sync);
    return () => { removeEventListener(WALLET_EVENT, sync); removeEventListener("storage", sync); };
  }, []);
  return c;
}
