// Level system: 100 levels, fast at the start and steeper later (about a year of daily study to reach 100).
// Level n needs 200 + 40 * (n - 1) XP to reach n + 1, so 100 needs ~214,000 XP in total.
export const MAX_LEVEL = 100;
const need = (n: number) => 200 + 40 * (n - 1);
/** Total XP at which a level starts. */
export const startXP = (n: number) => 200 * (n - 1) + 20 * (n - 1) * (n - 2);
export function levelOf(xp: number) {
  let n = 1;
  while (n < MAX_LEVEL && xp >= startXP(n + 1)) n++;
  const into = n === MAX_LEVEL ? 0 : xp - startXP(n), size = n === MAX_LEVEL ? 0 : need(n);
  return { level: n, into, size, left: size - into, fraction: size ? into / size : 1 };
}
export const level = (xp: number) => levelOf(xp).level;
/** The level already celebrated on this device. */
export const LEVEL_SEEN = "medquest.levelseen.v1";
/** XP that came from another device was celebrated there. */
export function celebrated(storage: Pick<Storage, "getItem" | "setItem">, xp: number) {
  const n = level(xp);
  if (n > (Number(storage.getItem(LEVEL_SEEN)) || 0)) storage.setItem(LEVEL_SEEN, String(n));
}
/** Rank titles along the way. */
export const ranks = [[1, "Student"], [10, "Intern"], [25, "Resident"], [50, "Specialist"], [75, "Consultant"], [100, "Professor"]] as const;
export const rankAt = (lvl: number) => [...ranks].reverse().find(([from]) => lvl >= from)![1];
/** Shop goods and card looks, by the level that opens them. Drinks and battle helpers open early on purpose; the rest spread to level 85.
 *  shortcut: names repeat the Shop catalogs (tests/levels.mjs checks they still match); a new Shop item needs a line here. */
export type GateKind = "drink" | "helper" | "frame" | "background" | "pet" | "card" | "outfit" | "title" | "color" | "font" | "weapon" | "room" | "desk" | "chair" | "face";
export const gates: { kind: GateKind; id: string; level: number; name: string }[] = [
  { kind: "drink", id: "tea", level: 1, name: "Tea" }, { kind: "drink", id: "coffee", level: 2, name: "Coffee" },
  { kind: "drink", id: "nescafe", level: 4, name: "Nescafé 3in1" }, { kind: "drink", id: "redbull", level: 6, name: "Red Cell" },
  { kind: "drink", id: "monster", level: 7, name: "Mito Power" },
  { kind: "helper", id: "hint", level: 2, name: "Hint" }, { kind: "helper", id: "fifty", level: 3, name: "Remove two" },
  { kind: "helper", id: "shield", level: 4, name: "Shield" }, { kind: "helper", id: "heart", level: 5, name: "Extra heart" },
  { kind: "pet", id: "chick", level: 6, name: "Nurse chick" }, { kind: "frame", id: "bronze", level: 8, name: "Bronze ring" },
  { kind: "background", id: "campus", level: 9, name: "Spring campus" }, { kind: "pet", id: "slime", level: 10, name: "Slime buddy" },
  { kind: "frame", id: "silver", level: 14, name: "Silver ring" }, { kind: "pet", id: "whitecat", level: 15, name: "Snow kitten" },
  { kind: "background", id: "cabin", level: 16, name: "Snowy cabin" }, { kind: "frame", id: "stethoscope", level: 20, name: "Stethoscope" },
  { kind: "pet", id: "heart", level: 22, name: "Little heart" }, { kind: "background", id: "rooftop", level: 24, name: "Cairo rooftop" },
  { kind: "card", id: "plus", level: 25, name: "Plus ID card" }, { kind: "frame", id: "laurel", level: 28, name: "Laurel wreath" },
  { kind: "pet", id: "jellyfish", level: 32, name: "Glow jelly" }, { kind: "background", id: "hospital", level: 34, name: "Night hospital" },
  { kind: "frame", id: "gold", level: 38, name: "Royal gold" }, { kind: "pet", id: "orangecat", level: 44, name: "Dr. Tabby" },
  { kind: "background", id: "underwater", level: 45, name: "Ocean lab" }, { kind: "frame", id: "neon", level: 50, name: "Neon pulse" },
  { kind: "pet", id: "dog", level: 58, name: "Dr. Pup" }, { kind: "background", id: "galaxy", level: 60, name: "Galaxy" },
  { kind: "frame", id: "fire", level: 65, name: "On fire" }, { kind: "pet", id: "owl", level: 72, name: "Professor owl" },
  { kind: "card", id: "premium", level: 75, name: "Premium ID card" }, { kind: "frame", id: "diamond", level: 85, name: "Diamond" },
  // Student skins: levels set by the owner in outfitShop (src/shop/cosmetics.ts).
  { kind: "outfit", id: "resident", level: 15, name: "Resident" }, { kind: "outfit", id: "navy", level: 25, name: "Navy scrubs" },
  { kind: "outfit", id: "blue", level: 30, name: "Blue scrubs" }, { kind: "outfit", id: "burgundy", level: 35, name: "Burgundy scrubs" }, { kind: "outfit", id: "surgeon", level: 40, name: "Surgeon" },
  { kind: "outfit", id: "emergency", level: 50, name: "Emergency" }, { kind: "outfit", id: "researcher", level: 60, name: "Researcher" },
  { kind: "outfit", id: "legendary", level: 80, name: "Legendary" },
  // Monster Battle weapons (rarer = later).
  { kind: "weapon", id: "hammer", level: 5, name: "Reflex hammer" }, { kind: "weapon", id: "syringe", level: 10, name: "Syringe launcher" },
  { kind: "weapon", id: "stethoscope", level: 15, name: "Sonic stethoscope" },
  { kind: "weapon", id: "saline", level: 20, name: "Saline bag" }, { kind: "weapon", id: "scalpel", level: 30, name: "Scalpel" },
  { kind: "weapon", id: "blood", level: 45, name: "Blood bag" }, { kind: "weapon", id: "defibrillator", level: 60, name: "Defibrillator" },
  // Study room (Shop tab "Study room"): designs, desk items and chairs; the free Night owls design needs no gate.
  { kind: "desk", id: "books-basic", level: 4, name: "Medical books" }, { kind: "desk", id: "lamp-basic", level: 5, name: "Desk lamp" },
  { kind: "chair", id: "night", level: 6, name: "Night owls chair" }, { kind: "desk", id: "tablet-basic", level: 11, name: "iPad" },
  { kind: "room", id: "cafe", level: 12, name: "Morning café" }, { kind: "chair", id: "cafe", level: 14, name: "Café chair" },
  { kind: "desk", id: "laptop-basic", level: 16, name: "Laptop" }, { kind: "desk", id: "lamp-premium", level: 28, name: "Lava lamp" },
  { kind: "room", id: "rooftop", level: 33, name: "Hospital rooftop" }, { kind: "chair", id: "rooftop", level: 36, name: "Rooftop chair" },
  { kind: "room", id: "lab", level: 42, name: "Anatomy lab" }, { kind: "desk", id: "books-premium", level: 42, name: "Ancient anatomy books" },
  { kind: "chair", id: "lab", level: 46, name: "Lab stool" }, { kind: "desk", id: "tablet-premium", level: 55, name: "Neon iPad" },
  { kind: "desk", id: "laptop-premium", level: 68, name: "Gold laptop" },
  // Face styles of the female doctor (Profile editor): free, opened by level alone.
  { kind: "face", id: "lipstick", level: 8, name: "Lipstick" }, { kind: "face", id: "eyeliner", level: 12, name: "Eyeliner" },
  { kind: "face", id: "round", level: 18, name: "Round glasses" }, { kind: "face", id: "square", level: 25, name: "Square glasses" },
  // Name styling (Names tab): cheap ones early, premium fonts and gradients late.
  { kind: "title", id: "rookie", level: 3, name: "Rookie Doctor" }, { kind: "color", id: "cyan", level: 4, name: "Cyan" },
  { kind: "color", id: "rose", level: 5, name: "Rose" }, { kind: "title", id: "owl", level: 7, name: "Night Owl" },
  { kind: "color", id: "emerald", level: 8, name: "Emerald" }, { kind: "font", id: "serif", level: 9, name: "Classic serif" },
  { kind: "title", id: "caffeine", level: 11, name: "Caffeine Powered" }, { kind: "font", id: "mono", level: 12, name: "Typewriter" },
  { kind: "font", id: "rounded", level: 13, name: "Friendly" }, { kind: "color", id: "gold", level: 18, name: "Gold" },
  { kind: "color", id: "violet", level: 19, name: "Violet" }, { kind: "title", id: "ace", level: 26, name: "Anatomy Ace" },
  { kind: "color", id: "sunset", level: 30, name: "Sunset" }, { kind: "title", id: "bluecode", level: 35, name: "Code Blue" },
  { kind: "font", id: "impact", level: 40, name: "Poster" }, { kind: "color", id: "aurora", level: 48, name: "Aurora" },
  { kind: "title", id: "surgeon", level: 55, name: "The Surgeon" }, { kind: "font", id: "elegant", level: 62, name: "Elegant" },
  { kind: "color", id: "molten", level: 70, name: "Molten gold" }, { kind: "title", id: "top", level: 78, name: "Top of the Class" },
  { kind: "font", id: "script", level: 90, name: "Handwritten" }, { kind: "title", id: "legend", level: 95, name: "Living Legend" },
];
/** The level that opens a Shop item (1 when it is not listed). */
export const gateLevel = (kind: string, id: string) => gates.find((g) => g.kind === kind && g.id === id)?.level ?? 1;
const label: Record<GateKind, string> = { drink: "Drink", helper: "Helper", frame: "Frame", background: "Background", pet: "Pet", card: "", outfit: "Student skin", title: "Title", color: "Name color", font: "Name font", weapon: "Weapon", room: "Study room", desk: "Desk item", chair: "Chair", face: "Women's face style" };
/** Everything that opens at a level (rank titles and Shop goods), by level. */
export const milestones = new Map<number, string[]>();
const add = (lvl: number, text: string) => milestones.set(lvl, [...(milestones.get(lvl) ?? []), text]);
for (const [lvl, name] of ranks) if (lvl > 1) add(lvl, `Rank: ${name}`);
for (const g of gates) if (g.level > 1) add(g.level, g.kind === "card" ? g.name : `${label[g.kind]}: ${g.name}`);
