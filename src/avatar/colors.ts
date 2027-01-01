// Gradient-map recoloring for the avatar's skin, iris and hair layers.
// Each pixel keeps its original lightness, so the artist's shading survives.
export type Ramp = readonly [string, string, string]; // shadow, mid, highlight
import { readCosmetics } from "../shop/cosmetics.ts";
const hairRamps = { Brown: null, Black: ["#141219", "#2e2a38", "#5d5870"], Blonde: ["#8c5a1e", "#d9ac55", "#fff0a8"], White: ["#8d8fa3", "#d4d6e0", "#ffffff"], Red: ["#5c140e", "#b23a1e", "#f08a4a"] } satisfies Record<string, Ramp | null>;
export const parts = {
  skin: { label: "Skin tone", options: { Original: null, Light: ["#c98f6f", "#ffd9bf", "#fff1e6"], Tan: ["#a8673f", "#dfa06e", "#f5c99b"], Brown: ["#6e3d24", "#a96c43", "#d39a6a"], Deep: ["#3b2018", "#6b3f2a", "#9c6648"] } },
  iris: { label: "Eye color", options: { Brown: null, Blue: ["#0f1f4d", "#2f6fd0", "#8fd0ff"], Green: ["#0f3320", "#2f8f4a", "#9be08a"], Gray: ["#2a2f38", "#7a8594", "#c9d2dc"], Hazel: ["#3a2410", "#8a6a2a", "#c9b060"] } },
  hair: { label: "Hair color", options: hairRamps },
  facial: { label: "Facial hair color", options: hairRamps },
} satisfies Record<string, { label: string; options: Record<string, Ramp | null> }>;
export type Part = keyof typeof parts;
// Each style-view image is one row of five equal cells: base, skin, eyes, iris, hair.
export const styles = { classic: "Classic", buzz: "Buzz cut", curly: "Curly", neat: "Neat", taper: "Taper fade", bun: "Man bun", receding: "Receding", bald: "Bald" } as const;
export type Style = keyof typeof styles;
// shortcut: these styles only have front art so far; add their side/back turnarounds to unlock the other views.
export const frontOnly: readonly Style[] = ["taper"];
// Facial hair is one 3-cell overlay (kept as drawn, skin, hair) placed at [x, y] on the 1024 front frame.
// Front view only: the side and back art has no facial hair yet.
// shaved: offset of beard-<id>-shaved.png, the same beard without its own mustache, drawn when a mustache is picked.
// alpha: drawn see-through (stubble); ownMustache: already has one, so the Mustache row is cleared and disabled;
// brown: ramp used for the unchanged "Brown" pick, when the art's own colors are skin-toned specks.
type FacialArt = { label: string; at: readonly [number, number]; shaved?: readonly [number, number]; alpha?: number; ownMustache?: boolean; brown?: Ramp };
export const beards = {
  none: { label: "None", at: [0, 0] }, stubble: { label: "Light stubble", at: [400, 330], shaved: [400, 330], alpha: 0.7, brown: ["#2e1810", "#4e2c1e", "#7a4e38"] },
  goatee: { label: "Goatee", at: [464, 340], shaved: [464, 340] }, chinstrap: { label: "Chin strap", at: [413, 330] },
  boxed: { label: "Short boxed", at: [411, 329], shaved: [411, 329] }, full: { label: "Full beard", at: [401, 329], shaved: [401, 329] },
  wizard: { label: "Wizard beard", at: [382, 329], ownMustache: true },
} satisfies Record<string, FacialArt>;
// Mustaches use the same art format (beard-<id>.png) and draw over any beard.
export const mustaches = {
  none: { label: "None", at: [0, 0] }, pencil: { label: "Pencil", at: [472, 352] }, chevron: { label: "Chevron", at: [456, 344] },
  handlebar: { label: "Handlebar", at: [448, 343] },
} satisfies Record<string, FacialArt>;
export type Mustache = keyof typeof mustaches;
export const facialArt = { ...beards, ...mustaches } as Record<Beard | Mustache, FacialArt>;
export type Beard = keyof typeof beards;
// Outfits share the front frame too. A body outfit erases the hairstyle's coat (body-mask at bodyMaskAt) and draws
// outfit-<id>.png (base, skin) at body, plus optional head gear (kept as drawn, skin, hair) at gear.
// An ownHead outfit is a full 5-cell row with its own head (cap, armor), so it replaces the hairstyle.
// Resident is the white coat every hairstyle is drawn in, so it is the only outfit with side and back views.
type OutfitArt = { label: string; only?: Gender; body?: readonly [number, number]; gear?: readonly [number, number]; ownHead?: boolean; noBeard?: boolean };
export type Gender = "male" | "female";
// The female doctor is drawn whole, with a ponytail, in every outfit (public/avatar/f-<id>.webp, scripts/avatar-female.py), front view.
// Her other hairstyles are heads (f-hair-<id>) put on the outfit without its head (f-body-<outfit>); scripts/female-hair.py cuts both.
// The surgeon's cap and mask keep the head drawn with them.
export const girlHair = { ponytail: "Ponytail", straight: "Long straight", wavy: "Long wavy", bob: "Bob", curly: "Curly", braids: "Two braids", bun: "High bun", hijab: "Hijab" } as const;
export type GirlHair = keyof typeof girlHair;
// Her face styles (f-face-<id>) open by level alone: gates of kind "face" in src/levels.ts.
export const glasses = { none: "None", round: "Round glasses", square: "Square glasses" } as const;
export const makeup = { none: "None", eyeliner: "Eyeliner", lipstick: "Lipstick" } as const;
export const outfits = {
  student: { label: "Medical student", body: [321, 375] },
  resident: { label: "Resident" },
  navy: { label: "Navy scrubs", body: [325, 396] },
  blue: { label: "Blue scrubs", body: [325, 396] },
  burgundy: { label: "Burgundy scrubs", only: "female" },
  surgeon: { label: "Surgeon", ownHead: true },
  emergency: { label: "Emergency", body: [318, 357] },
  researcher: { label: "Researcher", body: [319, 397], gear: [380, 132] },
  legendary: { label: "Legendary", ownHead: true, noBeard: true },
} satisfies Record<string, OutfitArt>;
export type Outfit = keyof typeof outfits;
export const outfitArt = outfits as Record<Outfit, OutfitArt>;
export const outfitsFor = (g: Gender) => (Object.keys(outfits) as Outfit[]).filter((o) => (outfitArt[o].only ?? g) === g);
export const bodyMaskAt = [315, 391] as const;
// shortcut: only the default is unlocked; the rest unlock with XP once the owner sets the XP goals.
export const unlockedOutfits: readonly Outfit[] = ["student"];
// Not drawn for the games yet: shown as "Soon" everywhere, for both doctors. Purchases stay saved and come back when removed from here.
export const comingSoon: readonly Outfit[] = ["burgundy", "surgeon", "emergency", "researcher", "legendary"];
/** Free outfits plus the ones bought in the Shop (src/shop/cosmetics.ts). */
export const outfitUnlocked = (storage: Pick<Storage, "getItem">, id: Outfit) => !comingSoon.includes(id) && (unlockedOutfits.includes(id) || readCosmetics(storage).owned.includes(`outfit:${id}`));
export const views = { front: "Front", left: "Left", right: "Right", back: "Back" } as const;
export type View = keyof typeof views;
export type Look = Record<Part, string> & { style: Style; beard: Beard; mustache: Mustache; outfit: Outfit; gender: Gender; girlHair: GirlHair; glasses: keyof typeof glasses; makeup: keyof typeof makeup };
export const original: Look = { gender: "male", outfit: "student", style: "classic", beard: "none", mustache: "none", skin: "Original", iris: "Brown", hair: "Brown", facial: "Brown", girlHair: "ponytail", glasses: "none", makeup: "none" };
// Swatch colors for the unchanged options, sampled from the master art.
export const originalSwatch: Record<Part, string> = { skin: "#ffcca2", iris: "#8a4a44", hair: "#6e3540", facial: "#6e3540" };

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export function gradientMap(data: Uint8ClampedArray, ramp: Ramp) {
  const lum: number[] = [];
  for (let i = 0; i < data.length; i += 4)
    if (data[i + 3]) lum.push(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
  if (!lum.length) return;
  const sorted = [...lum].sort((a, b) => a - b),
    lo = sorted[Math.floor(sorted.length * 0.02)],
    hi = Math.max(lo + 1, sorted[Math.floor(sorted.length * 0.98)]);
  const [s, m, l] = ramp.map(rgb);
  for (let i = 0, k = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue;
    const t = Math.min(1, Math.max(0, (lum[k++] - lo) / (hi - lo))),
      [a, b, u] = t < 0.5 ? [s, m, t * 2] : [m, l, (t - 0.5) * 2];
    for (let c = 0; c < 3; c++) data[i + c] = a[c] + (b[c] - a[c]) * u;
  }
}
const key = "medquest.avatar.v1";
// owned is where Shop purchases live; it differs from storage when the look comes from the account instead of this device.
// owned null: another student's doctor, whose purchases are not on this device, so the saved outfit is shown as it is.
export function loadLook(storage: Pick<Storage, "getItem">, owned: Pick<Storage, "getItem"> | null = storage): Look {
  try {
    const saved = JSON.parse(storage.getItem(key) ?? "{}");
    const look = { ...original };
    if (saved.gender === "female") look.gender = "female";
    for (const p of Object.keys(parts) as Part[])
      if (typeof saved[p] === "string" && saved[p] in parts[p].options) look[p] = saved[p];
    if (typeof saved.style === "string" && saved.style in styles) look.style = saved.style;
    if (typeof saved.girlHair === "string" && saved.girlHair in girlHair) look.girlHair = saved.girlHair;
    if (typeof saved.glasses === "string" && saved.glasses in glasses) look.glasses = saved.glasses;
    if (typeof saved.makeup === "string" && saved.makeup in makeup) look.makeup = saved.makeup;
    if (typeof saved.beard === "string" && saved.beard in beards) look.beard = saved.beard;
    if (!(typeof saved.facial === "string" && saved.facial in hairRamps)) look.facial = look.hair; // saved when beards followed the hair
    if (typeof saved.mustache === "string" && saved.mustache in mustaches) look.mustache = saved.mustache;
    else if (typeof saved.beard === "string" && saved.beard in mustaches) look.mustache = saved.beard; // saved before the split
    if (!comingSoon.includes(saved.outfit) && (!owned || outfitUnlocked(owned, saved.outfit)) && outfitsFor(look.gender).includes(saved.outfit)) look.outfit = saved.outfit;
    return look;
  } catch {
    return { ...original };
  }
}
export function saveLook(storage: Pick<Storage, "setItem">, look: Look) {
  try { storage.setItem(key, JSON.stringify(look)); return true; } catch { return false; }
}
// Fired by the Profile editor after each change, so the header doctor redraws.
export const LOOK_EVENT = "medquest:look";
/** The player's doctor: the account's saved one wins over this browser's copy; the card's gender always counts, also before a first save. */
export const playerLook = (card: { avatar: Record<string, unknown>; gender?: Gender } | null | undefined): Look =>
  card ? loadLook({ getItem: () => JSON.stringify({ ...(Object.keys(card.avatar).length ? card.avatar : loadLook(localStorage)), ...(card.gender ? { gender: card.gender } : {}) }) }, localStorage) : loadLook(localStorage);
/** Another student's doctor, from the avatar saved on their account. */
export const studentLook = (avatar: Record<string, unknown> | null | undefined, gender?: Gender): Look =>
  loadLook({ getItem: () => JSON.stringify({ ...avatar, ...(gender ? { gender } : {}) }) }, null);
/** Puts the student card's doctor (male or female) in this browser's look, which the games read. */
export function saveGender(storage: Pick<Storage, "getItem" | "setItem">, gender: Gender) {
  let saved = {};
  try { saved = JSON.parse(storage.getItem(key) ?? "{}"); } catch { /* damaged: start again */ }
  try { storage.setItem(key, JSON.stringify({ ...saved, gender })); } catch { /* storage blocked */ }
}
