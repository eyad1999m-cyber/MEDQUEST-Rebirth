// Hospital building (owner spec 10.1, plan H3): the player starts with Reception and one Patient
// Room and opens departments one by one with coins. Each department has levels 1 to MAX_LEVEL;
// some levels need other departments first.
export const MAX_LEVEL = 3;
type Need = [id: DepartmentId, level: number];
type Department = { id: DepartmentId; name: string; blurb: string; base: number; needs: Need[][] };
export type DepartmentId = "reception" | "room" | "pharmacy" | "lab" | "ultrasound" | "er" | "ot" | "icu" | "garage";

/** base: coins to open (level 1); level n costs base × n. needs[n - 1]: what level n requires. */
export const departments: Department[] = [
  { id: "reception", name: "Reception", blurb: "Welcomes patients to your hospital.", base: 200, needs: [[], [], []] },
  { id: "room", name: "Patient Room", blurb: "Where your patient is cared for.", base: 300, needs: [[], [["pharmacy", 1]], [["lab", 1], ["reception", 2]]] },
  { id: "pharmacy", name: "Pharmacy", blurb: "Stocks the medicine your patients need.", base: 300, needs: [[["reception", 1]], [], []] },
  { id: "lab", name: "Laboratory", blurb: "Runs the blood tests behind every diagnosis.", base: 450, needs: [[["reception", 1]], [], []] },
  { id: "ultrasound", name: "Ultrasound", blurb: "Imaging for the cases that need a closer look.", base: 600, needs: [[["lab", 1]], [], []] },
  { id: "er", name: "Emergency Room", blurb: "Takes the urgent cases.", base: 800, needs: [[["reception", 2]], [], []] },
  { id: "ot", name: "Operating Theater", blurb: "Surgery for the hardest cases.", base: 1200, needs: [[["er", 1], ["lab", 2]], [], []] },
  { id: "icu", name: "ICU", blurb: "Intensive care for critical patients.", base: 1500, needs: [[["ot", 1]], [], []] },
  { id: "garage", name: "Ambulance Garage", blurb: "Home of the ambulance that brings in urgent cases.", base: 1000, needs: [[["er", 1]], [], []] }, // provisional price
];
export const STARTING: Record<DepartmentId, number> = { reception: 1, room: 1, pharmacy: 0, lab: 0, ultrasound: 0, er: 0, ot: 0, icu: 0, garage: 0 };
export type Levels = Record<DepartmentId, number>;
const KEY = "medquest.hospital.departments.v1";

export function readLevels(storage: Storage): Levels {
  const out = { ...STARTING };
  try {
    const saved = JSON.parse(storage.getItem(KEY) ?? "{}") ?? {};
    for (const d of departments) {
      const n = saved[d.id];
      if (Number.isSafeInteger(n) && n >= STARTING[d.id] && n <= MAX_LEVEL) out[d.id] = n;
    }
  } catch { /* a damaged record falls back to the starting hospital */ }
  return out;
}
export const writeLevels = (storage: Storage, levels: Levels) => storage.setItem(KEY, JSON.stringify(levels));

export const nameOf = (id: DepartmentId) => departments.find(d => d.id === id)!.name;

/** The next level of a department: its cost and the requirements still missing (null at the top level). */
export function nextLevel(levels: Levels, id: DepartmentId) {
  const d = departments.find(x => x.id === id)!, level = levels[id] + 1;
  if (level > MAX_LEVEL) return null;
  const missing = d.needs[level - 1].filter(([need, n]) => levels[need] < n);
  return { level, cost: d.base * level, missing };
}
