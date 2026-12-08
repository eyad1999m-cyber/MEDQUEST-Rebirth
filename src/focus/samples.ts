export type StudySession = {
  id: string;
  subject: string;
  topic: string;
  minutes: number;
};
export type Sample = StudySession & { completedAt: number };
const prefix = "medquest.focus.sample.v1.";
export const milestones = [1, 100, 500] as const;
export function storeSample(storage: Storage, sample: Sample) {
  const key = prefix + sample.id;
  if (storage.getItem(key) === null)
    storage.setItem(key, JSON.stringify(sample));
}
export function readSamples(storage: Storage): Sample[] {
  const samples: Sample[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (!key?.startsWith(prefix)) continue;
    try {
      const s = JSON.parse(storage.getItem(key) ?? "null");
      if (
        s &&
        key === prefix + s.id &&
        typeof s.subject === "string" &&
        typeof s.topic === "string" &&
        Number.isFinite(s.minutes) &&
        Number.isFinite(s.completedAt)
      )
        samples.push(s);
    } catch {
      /* Ignore a damaged record without losing other samples. */
    }
  }
  return samples.sort((a, b) => b.completedAt - a.completedAt);
}

// An absolute slot encodes both the zero-based page and its position on that page.
const positionKey = (id: string) => "medquest.focus.position.v1." + id;
export function cabinetSamples(storage: Storage, preferredId?: string, preferredSlot?: number | null) {
  const records = readSamples(storage).reverse();
  const used = new Set<number>();
  const placed = records.map(sample => {
    const value = storage.getItem(positionKey(sample.id));
    const slot = value === null ? -1 : Number(value);
    if (Number.isSafeInteger(slot) && slot >= 0 && !used.has(slot)) {
      used.add(slot);
      return { ...sample, slot };
    }
    return { ...sample, slot: -1 };
  });
  let firstFree = 0;
  for (const sample of placed) {
    if (sample.slot !== -1) continue;
    while (used.has(firstFree)) firstFree++;
    sample.slot = sample.id === preferredId && preferredSlot != null && !used.has(preferredSlot)
      ? preferredSlot : firstFree;
    used.add(sample.slot);
    storage.setItem(positionKey(sample.id), String(sample.slot));
  }
  return placed;
}

export function moveCabinetSample(storage: Storage, id: string, slot: number) {
  const samples = cabinetSamples(storage);
  if (!Number.isSafeInteger(slot) || slot < 0 || !samples.some(s => s.id === id) || samples.some(s => s.slot === slot))
    return false;
  storage.setItem(positionKey(id), String(slot));
  return true;
}
