import { readCosmetics } from "../shop/cosmetics.ts";
import { balance, spend } from "../economy/wallet.ts";
import { readSamples } from "../focus/samples.ts";
import { gateLevel } from "../levels.ts";
import { unlocked } from "../wallet.ts";
// Study room art (public/study-room, cut by scripts/study-room-art.py): room designs and desk items sold in the Shop.
export const themes = { night: "Night owls", cafe: "Morning café", rooftop: "Hospital rooftop", lab: "Anatomy lab" } as const;
export type Theme = keyof typeof themes;
// Night owls comes free; a host can pick only designs they bought.
export const themePrices: Record<Theme, number> = { night: 0, cafe: 500, rooftop: 800, lab: 800 };

// Width is the item's pixel width in the 2048-wide item sheet, so every item keeps the same scale.
// shortcut: prices are a first guess until the owner sets the economy.
export const items = {
  "laptop-basic": { name: "Laptop", price: 300, width: 308 },
  "tablet-basic": { name: "iPad", price: 250, width: 185 },
  "books-basic": { name: "Medical books", price: 100, width: 231 },
  "lamp-basic": { name: "Desk lamp", price: 80, width: 165 },
  "laptop-premium": { name: "Gold laptop", price: 1200, width: 309 },
  "tablet-premium": { name: "Neon iPad", price: 1000, width: 187 },
  "books-premium": { name: "Ancient anatomy books", price: 400, width: 231 },
  "lamp-premium": { name: "Lava lamp", price: 320, width: 91 },
} as const;
export type Item = keyof typeof items;
export const maxPlaced = 2;
// Chairs: every room has its own, but a bought chair can be worn in any room (sent as chair-<id> in the heartbeat items).
// shortcut: prices are a first guess until the owner sets the economy.
export const chairs = { night: { name: "Night owls chair", price: 250 }, cafe: { name: "Café chair", price: 300 }, rooftop: { name: "Rooftop chair", price: 400 }, lab: { name: "Lab stool", price: 400 } } as const;
export type Chair = keyof typeof chairs;
export const chairArt = (c: Chair) => (c === "night" ? "chair" : `chair-${c}`);
export const isChair = (v: unknown): v is Chair => typeof v === "string" && v in chairs;
export type Product = Item | Theme | `chair-${Chair}`;
export const price = (p: Product) => (p.startsWith("chair-") ? chairs[p.slice(6) as Chair].price : p in items ? items[p as Item].price : themePrices[p as Theme]);

/** The level gate of a product (see src/levels.ts): [kind, id] for unlocked() and gateLevel(). */
export const gateOf = (p: Product): [string, string] => (p.startsWith("chair-") ? ["chair", p.slice(6)] : p in items ? ["desk", p] : ["room", p]);
export const needLevel = (p: Product) => gateLevel(...gateOf(p));

const deskKey = "medquest.desk.v1";
type Store = Pick<Storage, "getItem" | "setItem">;
const read = (s: Store, key: string) => { try { return JSON.parse(s.getItem(key) ?? "{}") ?? {}; } catch { return {}; } };
// Merges into the stored desk so one kind of purchase never drops another.
const save = (s: Store, patch: object) => s.setItem(deskKey, JSON.stringify({ ...read(s, deskKey), ...patch }));
const known = (v: unknown): Item[] => (Array.isArray(v) ? v.filter((i): i is Item => i in items) : []);

/** What the room shows for me: my placed desk items and the pet I wear (sent as pet-<id>). */
export const roomItems = (s: Store): string[] => [...loadDesk(s).placed, ...(readCosmetics(s).pet ? [`pet-${readCosmetics(s).pet}`] : []), ...(loadDesk(s).chair ? [`chair-${loadDesk(s).chair}`] : [])];
export function loadDesk(s: Store) {
  const d = read(s, deskKey), owned = known(d.owned),
    rooms = (Array.isArray(d.owned) ? d.owned : []).filter((t: unknown): t is Theme => typeof t === "string" && t in themes && t !== "night");
  const myChairs = (Array.isArray(d.chairs) ? d.chairs : []).filter(isChair) as Chair[];
  return { owned, themes: ["night", ...rooms] as Theme[], placed: known(d.placed).filter((i) => owned.includes(i)).slice(0, maxPlaced), chairs: myChairs, chair: (myChairs.includes(d.chair) ? d.chair : "") as Chair | "" };
}
// One balance with the header and hospital: Focus Lab minutes + game coins - spending (src/economy/wallet.ts).
export const coins = (s: Storage) => balance(s, readSamples(s));

// Pays from the same device wallet as the games and leaderboard prizes. Returns false when coins are short.
export function buy(s: Storage, product: Product) {
  const desk = loadDesk(s), mine: string[] = [...desk.owned, ...desk.themes];
  if (!unlocked(s, ...gateOf(product))) return false;
  if (product.startsWith("chair-")) {
    const c = product.slice(6) as Chair;
    if (desk.chairs.includes(c) || !spend(s, readSamples(s), price(product))) return false;
    save(s, { chairs: [...desk.chairs, c], chair: c }); // a new chair is worn at once
    return true;
  }
  if (mine.includes(product) || !spend(s, readSamples(s), price(product))) return false;
  save(s, { owned: [...mine.filter((p) => p !== "night"), product] });
  return true;
}
// A desk holds one study item (laptop, iPad or books) in front of the student and one lamp beside it.
export const isLamp = (item: Item) => item.startsWith("lamp");
// Puts an owned item on my desk, replacing the one of its kind, or takes it off.
export function toggle(s: Store, item: Item) {
  const desk = loadDesk(s);
  if (!desk.owned.includes(item)) return desk.placed;
  const placed = desk.placed.includes(item) ? desk.placed.filter((i) => i !== item)
    : [...desk.placed.filter((i) => isLamp(i) !== isLamp(item)), item];
  save(s, { owned: [...desk.owned, ...desk.themes.slice(1)], placed });
  return placed;
}
// Wear a bought chair in every room, or "" to follow each room's own chair.
export function wearChair(s: Store, chair: Chair | "") {
  if (chair && !loadDesk(s).chairs.includes(chair)) return;
  save(s, { chair });
}
