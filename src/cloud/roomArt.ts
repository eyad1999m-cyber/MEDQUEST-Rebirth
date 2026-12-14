// Study room art (public/study-room, cut by scripts/study-room-art.py) and desk items bought with coins.
export const themes = { night: "Night owls", cafe: "Morning café", rooftop: "Hospital rooftop", lab: "Anatomy lab" } as const;
export type Theme = keyof typeof themes;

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

const deskKey = "medquest.desk.v1", walletKey = "medquest.rewards.v1";
type Store = Pick<Storage, "getItem" | "setItem">;
const read = (s: Store, key: string) => { try { return JSON.parse(s.getItem(key) ?? "{}") ?? {}; } catch { return {}; } };
const known = (v: unknown): Item[] => (Array.isArray(v) ? v.filter((i): i is Item => i in items) : []);

export function loadDesk(s: Store) {
  const d = read(s, deskKey), owned = known(d.owned);
  return { owned, placed: known(d.placed).filter((i) => owned.includes(i)).slice(0, maxPlaced) };
}
export const coins = (s: Store) => { const c = read(s, walletKey).coins; return Number.isInteger(c) && c > 0 ? c : 0; };

// Pays from the same device wallet as the games and leaderboard prizes. Returns false when coins are short.
export function buy(s: Store, item: Item) {
  const desk = loadDesk(s), w = read(s, walletKey), price = items[item].price;
  if (desk.owned.includes(item) || coins(s) < price) return false;
  s.setItem(walletKey, JSON.stringify({ ...w, coins: coins(s) - price }));
  s.setItem(deskKey, JSON.stringify({ ...desk, owned: [...desk.owned, item] }));
  if (typeof window !== "undefined") window.dispatchEvent(new Event("medquest:wallet"));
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
  s.setItem(deskKey, JSON.stringify({ ...desk, placed }));
  return placed;
}
