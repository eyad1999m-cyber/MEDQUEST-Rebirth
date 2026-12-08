export type StudySession = {
  id: string;
  subject: string;
  topic: string;
  minutes: number;
};
export type Sample = StudySession & { completedAt: number };
export type StoredSample = Sample & { page: number; shelf: number; slot: number };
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

const positionKey = (id: string) => "medquest.focus.position.v1." + id;
const slotsPerShelf = 6;
const shelvesPerPage = 3;
type CabinetLocation = { page: number; shelf: number; slot: number };
export function cabinetSamples(
  storage: Storage,
  preferredId?: string,
  preferredLocation?: CabinetLocation | null,
): StoredSample[] {
  const records = readSamples(storage).reverse();
  const used = new Set<string>();
  const placed: StoredSample[] = records.map(sample => {
    const value = storage.getItem(positionKey(sample.id));
    if (value !== null && value.startsWith("v2:")) {
      const [page, shelf, slot] = value.slice(3).split(":").map(Number);
      const key = `${page}:${shelf}:${slot}`;
      if (validLocation(page, shelf, slot) && !used.has(key)) {
        used.add(key);
        return { ...sample, page, shelf, slot };
      }
    }
    if (value !== null && !value.startsWith("v2:")) {
      const oldSlot = Number(value);
      if (Number.isSafeInteger(oldSlot) && oldSlot >= 0) {
        const page = Math.floor(oldSlot / slotsPerShelf);
        const shelf = 0;
        const slot = oldSlot % slotsPerShelf;
        const key = `${page}:${shelf}:${slot}`;
        if (!used.has(key)) {
          used.add(key);
          storage.setItem(positionKey(sample.id), encodeLocation({ page, shelf, slot }));
          return { ...sample, page, shelf, slot };
        }
      }
    }
    return { ...sample, page: -1, shelf: -1, slot: -1 };
  });
  for (const sample of placed) {
    if (sample.slot !== -1) continue;
    const requested = sample.id === preferredId ? preferredLocation : null;
    let location = requested && validLocation(requested.page, requested.shelf, requested.slot) && !used.has(locationKey(requested)) ? requested : null;
    for (let page = 0; !location; page++) {
      for (let shelf = 0; shelf < shelvesPerPage && !location; shelf++) {
        for (let slot = 0; slot < slotsPerShelf && !location; slot++) {
          const candidate = { page, shelf, slot };
          if (!used.has(locationKey(candidate))) location = candidate;
        }
      }
    }
    Object.assign(sample, location);
    used.add(locationKey(location));
    storage.setItem(positionKey(sample.id), encodeLocation(location));
  }
  return placed;
}

export function moveCabinetSample(storage: Storage, id: string, location: CabinetLocation) {
  const samples = cabinetSamples(storage);
  if (!validLocation(location.page, location.shelf, location.slot) || !samples.some(s => s.id === id) || samples.some(s => locationKey(s) === locationKey(location)))
    return false;
  storage.setItem(positionKey(id), encodeLocation(location));
  return true;
}

function validLocation(page: number, shelf: number, slot: number) {
  return Number.isSafeInteger(page) && page >= 0 && Number.isSafeInteger(shelf) && shelf >= 0 && shelf < shelvesPerPage && Number.isSafeInteger(slot) && slot >= 0 && slot < slotsPerShelf;
}
const locationKey = (location: CabinetLocation) => `${location.page}:${location.shelf}:${location.slot}`;
const encodeLocation = (location: CabinetLocation) => `v2:${locationKey(location)}`;
