// Puts the equipped weapon in the doctor's hand: each doctor strip is redrawn once per fight with the weapon behind the fist.
// Weapon art: public/battle/weapon-<id>.webp and shot-<id>.webp from scripts/weapon-art.py. Names, prices and rarity: src/shop/cosmetics.ts.
import type { Sound } from "./sfx";
import type { Look } from "../avatar/colors";
import type { AnyWeapon } from "../shop/cosmetics";

/** The square cell every doctor frame is drawn into, with room for a raised weapon. The art itself is 420 high; its width varies. */
const cell = 480;
type Anim = "idle" | "attack" | "hurt" | "win";
// Per frame: the hand's x and y, then how far up the weapon aims in degrees (0 = straight at the monster).
type Hold = [number, number, number];
const hands = {
  doctor: {
    idle: [[242, 213, 62], [242, 213, 65], [242, 213, 68], [242, 213, 65]],
    attack: [[257, 195, 118], [248, 135, 72], [254, 175, 22], [242, 260, 40]],
    hurt: [[231, 226, 75], [222, 260, 85]],
    win: [[242, 210, 65], [248, 126, 95], [242, 115, 82], [248, 117, 95]],
  },
  "doctor-f-student": {
    idle: [[291, 255, 50], [292, 245, 54], [303, 222, 62], [292, 253, 54]],
    attack: [[90, 182, 224], [307, 158, 30], [312, 185, 6], [292, 250, 45]],
    hurt: [[303, 203, 68], [305, 185, 74]],
    win: [[293, 255, 50], [288, 272, 44], [320, 85, 108], [313, 110, 105]],
  },
  "doctor-f-resident": {
    idle: [[297, 182, 50], [297, 170, 54], [298, 166, 58], [296, 182, 50]],
    attack: [[301, 182, 75], [312, 105, 60], [349, 169, 6], [296, 182, 50]],
    hurt: [[296, 166, 68], [289, 147, 74]],
    win: [[284, 275, 45], [286, 274, 44], [305, 57, 108], [300, 89, 105]],
  },
  "doctor-f-blue": {
    idle: [[287, 187, 50], [291, 170, 54], [291, 170, 58], [287, 187, 50]],
    attack: [[298, 243, 70], [325, 103, 60], [365, 165, 6], [287, 187, 50]],
    hurt: [[296, 161, 68], [288, 153, 74]],
    win: [[270, 270, 45], [293, 277, 44], [293, 38, 108], [291, 58, 105]],
  },
  "doctor-f-navy": {
    idle: [[290, 193, 50], [290, 187, 54], [289, 183, 58], [288, 193, 50]],
    attack: [[296, 237, 70], [327, 107, 60], [363, 172, 6], [288, 193, 50]],
    hurt: [[305, 149, 68], [322, 168, 74]],
    win: [[249, 283, 45], [263, 284, 44], [282, 55, 108], [279, 93, 105]],
  },
} satisfies Record<string, Record<Anim, Hold[]>>;
export type Body = keyof typeof hands;
// shortcut: outfits without their own battle strips fight in the student's; add an outfit's hands here once scripts/female-poses.py has cut it.
export const bodyOf = (look: Look): Body => {
  if (look.gender !== "female") return "doctor";
  const own = `doctor-f-${look.outfit}`;
  return own in hands ? own as Body : "doctor-f-student";
};
// size: drawn width in doctor pixels. grip: the point of the art that sits in the fist (0 to 1).
// hangs: bags and paddles are upright in the art and swing (degrees, attack frames) instead of aiming.
type Rig = { size: number; grip: [number, number]; hangs?: [number, number, number, number]; sound: Sound; glow: string };
export const rigs: Record<AnyWeapon, Rig> = {
  pen: { size: 180, grip: [0.34, 0.66], sound: "zap", glow: "160,230,255" },
  hammer: { size: 185, grip: [0.27, 0.73], sound: "clang", glow: "255,190,80" },
  syringe: { size: 180, grip: [0.4, 0.6], sound: "dart", glow: "110,255,130" },
  saline: { size: 150, grip: [0.43, 0.06], hangs: [35, -35, -80, -20], sound: "splash", glow: "110,200,255" },
  scalpel: { size: 170, grip: [0.3, 0.7], sound: "slash", glow: "235,245,255" },
  blood: { size: 150, grip: [0.54, 0.05], hangs: [35, -35, -80, -20], sound: "splash", glow: "255,70,70" },
  stethoscope: { size: 160, grip: [0.36, 0.2], hangs: [40, -30, -62, -15], sound: "beep", glow: "90,230,255" },
  defibrillator: { size: 165, grip: [0.14, 0.42], hangs: [14, -14, -20, -6], sound: "shock", glow: "255,225,90" },
};
// Root paths: these go into CSS variables, which a built stylesheet resolves from /assets/.
export const weaponArt = (id: AnyWeapon) => `/battle/weapon-${id}.webp`;
export const shotArt = (id: AnyWeapon) => `/battle/shot-${id}.webp`;

const load = async (src: string) => { const im = new Image(); im.src = src; await im.decode(); return im; };
/** The strip with the weapon drawn in, as a blob URL; every frame is a cell × cell square with the feet on the bottom line. */
export async function arm(url: string, anim: Anim, who: Body, id: AnyWeapon): Promise<string> {
  const rig = rigs[id], holds: Hold[] = hands[who][anim];
  const [body, art] = await Promise.all([load(url), load(weaponArt(id)).catch(() => null)]); // no weapon art: the doctor fights bare-handed
  const c = document.createElement("canvas"), ctx = c.getContext("2d")!, side = 256, w = body.naturalWidth / holds.length, h = body.naturalHeight;
  c.width = cell * holds.length; c.height = cell;
  holds.forEach(([x, y, aim], i) => {
    if (art) {
      const turn = rig.hangs ? (anim === "attack" ? rig.hangs[i] : (aim - 65) / 2) : 45 - aim;
      ctx.save();
      ctx.beginPath(); ctx.rect(i * cell, 0, cell, cell); ctx.clip();
      ctx.translate(i * cell + x, y + cell - h);
      ctx.rotate((turn * Math.PI) / 180);
      ctx.drawImage(art, i * side, 0, side, side, -rig.grip[0] * rig.size, -rig.grip[1] * rig.size, rig.size, rig.size);
      ctx.restore();
    }
    ctx.drawImage(body, i * w, 0, w, h, i * cell, cell - h, w, h);
  });
  return new Promise((ok, fail) => c.toBlob((b) => (b ? ok(URL.createObjectURL(b)) : fail(new Error("weapon drawing failed")))));
}
