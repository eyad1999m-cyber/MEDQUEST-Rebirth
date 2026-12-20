import { useEffect, useState } from "react";
import { spend, WALLET_EVENT } from "../economy/wallet.ts";
import { readSamples } from "../focus/samples.ts";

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
export type Pet = keyof typeof pets;
export type Mood = "idle" | "blink" | "happy" | "sleep";
export const petArt = (id: Pet, mood: Mood) => `./shop/pets/${id}-${mood}.webp`;
export type Frame = keyof typeof frames;
export type Background = keyof typeof backgrounds;
type Kind = "frame" | "background" | "pet";
export type Cosmetics = { owned: string[]; frame: Frame | null; background: Background | null; pet: Pet | null };

const key = "medquest.cosmetics.v1";
const catalogs: Record<Kind, Record<string, { price: number }>> = { frame: frames, background: backgrounds, pet: pets };
const catalog = (kind: Kind) => catalogs[kind];
export const frameArt = (id: Frame) => `./shop/frames/${id}.webp`;
export const backgroundArt = (id: Background) => `./shop/backgrounds/${id}.webp`;
// Ids are stored as "frame:gold" so a frame and a background can never clash.
const tag = (kind: Kind, id: string) => `${kind}:${id}`;

export function readCosmetics(s: Pick<Storage, "getItem">): Cosmetics {
  let d: Partial<Cosmetics> | null = null;
  try { d = JSON.parse(s.getItem(key) ?? "null"); } catch { /* damaged record: start again */ }
  const owned = (Array.isArray(d?.owned) ? d.owned : []).filter((t): t is string => typeof t === "string" && (Object.keys(catalogs) as Kind[]).some((k) => Object.keys(catalogs[k]).some((id) => tag(k, id) === t)));
  const worn = <T extends string>(kind: Kind, id: unknown) => (typeof id === "string" && owned.includes(tag(kind, id)) ? id as T : null);
  return { owned, frame: worn<Frame>("frame", d?.frame), background: worn<Background>("background", d?.background), pet: worn<Pet>("pet", d?.pet) };
}
function save(s: Storage, c: Cosmetics) {
  s.setItem(key, JSON.stringify(c));
  if (typeof window !== "undefined") window.dispatchEvent(new Event(WALLET_EVENT));
}
export const owns = (c: Cosmetics, kind: Kind, id: string) => c.owned.includes(tag(kind, id));

// Pays and wears it at once; false when already owned, unknown, or coins are short.
export function buyCosmetic(s: Storage, kind: Kind, id: string) {
  const c = readCosmetics(s), item = Object.hasOwn(catalog(kind), id) ? catalog(kind)[id] : null;
  if (!item || owns(c, kind, id) || !spend(s, readSamples(s), item.price)) return false;
  save(s, { ...readCosmetics(s), owned: [...c.owned, tag(kind, id)], [kind]: id });
  return true;
}
// Wears an owned item, or takes it off with null.
export function wear(s: Storage, kind: Kind, id: string | null) {
  const c = readCosmetics(s);
  if (id !== null && !owns(c, kind, id)) return false;
  save(s, { ...c, [kind]: id });
  return true;
}
export function useCosmetics() {
  const [c, set] = useState(() => readCosmetics(localStorage));
  useEffect(() => {
    const sync = () => set(readCosmetics(localStorage));
    addEventListener(WALLET_EVENT, sync); addEventListener("storage", sync);
    return () => { removeEventListener(WALLET_EVENT, sync); removeEventListener("storage", sync); };
  }, []);
  return c;
}
