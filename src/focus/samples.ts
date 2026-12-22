import { grant } from "../wallet.ts";
export type StudySession = {
  id: string;
  subject: string;
  topic: string;
  minutes: number;
  /** Free text from the student, e.g. "first time" or "review". */
  note?: string;
  /** How many friends studied with the student (study room). Such samples wait to be stored by hand and look different in the cabinet. */
  friends?: number;
};
/** pages: book pages read during the session (counted in the reader, editable by the student). */
export type Sample = StudySession & { completedAt: number; name?: string; pages?: number };
export type StoredSample = Sample & { page: number; shelf: number; slot: number };
const prefix = "medquest.focus.sample.v1.";
export const milestones = [1, 100, 500] as const;
export const XP_PER_MINUTE = 1;
/** Stores a finished session once and pays its XP. Its coins are worked out from the stored sample (economy/wallet.ts). */
export function storeSample(storage: Storage, sample: Sample) {
  const key = prefix + sample.id;
  if (storage.getItem(key) !== null) return;
  storage.setItem(key, JSON.stringify(sample));
  grant(storage, { xp: Math.max(0, Math.floor(sample.minutes)) * XP_PER_MINUTE, coins: 0 });
}
const heldKey = "medquest.room.held.v1";
/** Samples studied with friends wait here, outside the cabinet, until the student stores them by hand. */
export function readHeld(storage: Storage): Sample[] { try { const a = JSON.parse(storage.getItem(heldKey) ?? "[]"); return Array.isArray(a) ? a : []; } catch { return []; } }
export function writeHeld(storage: Storage, all: Sample[]) { storage.setItem(heldKey, JSON.stringify(all)); }
export function holdSample(storage: Storage, sample: Sample) {
  writeHeld(storage, [...readHeld(storage).filter(s => s.id !== sample.id), sample]);
}
export type LabelEdit = { name: string; subject: string; topic: string; pages?: number; note?: string };
/** Rewrites only the editable label fields; ID, duration and completion time are kept. */
export function updateSample(storage: Storage, id: string, edit: LabelEdit) {
  const subject = edit.subject.trim(), topic = edit.topic.trim(), name = edit.name.trim();
  const current = readSamples(storage).find(s => s.id === id);
  if (!current || !subject || !topic) return false;
  const next: Sample = { id: current.id, subject, topic, minutes: current.minutes, completedAt: current.completedAt };
  if (current.friends) next.friends = current.friends;
  if (name) next.name = name;
  const pages = edit.pages ?? current.pages;
  if (Number.isSafeInteger(pages) && pages! >= 0) next.pages = pages;
  const note = (edit.note ?? current.note)?.trim();
  if (note) next.note = note;
  storage.setItem(prefix + id, JSON.stringify(next));
  return true;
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
        Number.isFinite(s.completedAt) &&
        (s.name === undefined || typeof s.name === "string") &&
        (s.pages === undefined || (Number.isSafeInteger(s.pages) && s.pages >= 0)) &&
        (s.note === undefined || typeof s.note === "string") &&
        (s.friends === undefined || (Number.isSafeInteger(s.friends) && s.friends > 0))
      )
        samples.push(s);
    } catch {
      /* Ignore a damaged record without losing other samples. */
    }
  }
  return samples.sort((a, b) => b.completedAt - a.completedAt);
}

/** Samples given to a hospital patient as a blood transfusion. They leave the cabinet but stay on record. */
export type UsedSample = { at: number; patient: string };
const usedKey = "medquest.focus.used.v1";
export function readUsed(storage: Storage): Record<string, UsedSample> {
  try {
    const all = JSON.parse(storage.getItem(usedKey) ?? "{}"), out: Record<string, UsedSample> = {};
    for (const [id, u] of Object.entries(all ?? {}) as [string, UsedSample][])
      if (u && Number.isFinite(u.at) && typeof u.patient === "string") out[id] = { at: u.at, patient: u.patient };
    return out;
  } catch { return {}; }
}
export function markUsed(storage: Storage, ids: string[], patient: string, at: number) {
  const all = readUsed(storage);
  for (const id of ids) all[id] ??= { at, patient };
  storage.setItem(usedKey, JSON.stringify(all));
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
  const given = readUsed(storage);
  const records = readSamples(storage).reverse().filter(s => !given[s.id]);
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

export type SampleLabel = { id: string; shortId: string; name: string; subject: string; topic: string; minutes: string; dateTime: string; status: string; location: string };
const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** Fixed, locale-independent completion timestamp, e.g. "7 Dec 2026, 14:32". */
export function formatLabelDate(time: number) {
  const date = new Date(time);
  if (!Number.isFinite(date.getTime())) return "Not recorded";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}, ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
export function sampleLabel(sample: StoredSample, inTransfer = false): SampleLabel {
  return {
    id: sample.id,
    shortId: sample.id.length > 9 ? "…" + sample.id.slice(-6) : sample.id,
    name: sample.name?.trim() || "Unnamed Sample",
    subject: sample.subject,
    topic: sample.topic,
    minutes: sample.minutes + " min",
    dateTime: formatLabelDate(sample.completedAt),
    status: inTransfer ? "In transfer" : "Stored",
    location: sample.slot < 0 ? "Unassigned" : `P${sample.page + 1} · S${sample.shelf + 1} · Slot ${sample.slot + 1}`,
  };
}

/* Code 39 (ISO/IEC 16388) element widths: bar, space, bar ... bar; "w" = wide. */
const code39Table: Record<string, string> = {
  "0": "nnnwwnwnn", "1": "wnnwnnnnw", "2": "nnwwnnnnw", "3": "wnwwnnnnn", "4": "nnnwwnnnw",
  "5": "wnnwwnnnn", "6": "nnwwwnnnn", "7": "nnnwnnwnw", "8": "wnnwnnwnn", "9": "nnwwnnwnn",
  A: "wnnnnwnnw", B: "nnwnnwnnw", C: "wnwnnwnnn", D: "nnnnwwnnw", E: "wnnnwwnnn",
  F: "nnwnwwnnn", G: "nnnnnwwnw", H: "wnnnnwwnn", I: "nnwnnwwnn", J: "nnnnwwwnn",
  K: "wnnnnnnww", L: "nnwnnnnww", M: "wnwnnnnwn", N: "nnnnwnnww", O: "wnnnwnnwn",
  P: "nnwnwnnwn", Q: "nnnnnnwww", R: "wnnnnnwwn", S: "nnwnnnwwn", T: "nnnnwnwwn",
  U: "wwnnnnnnw", V: "nwwnnnnnw", W: "wwwnnnnnn", X: "nwnnwnnnw", Y: "wwnnwnnnn",
  Z: "nwwnwnnnn", "-": "nwnnnnwnw", ".": "wwnnnnwnn", " ": "nwwnnnwnn", "*": "nwnnwnwnn",
  $: "nwnwnwnnn", "/": "nwnwnnnwn", "+": "nwnnnwnwn", "%": "nnnwnwnwn",
};
export const code39Patterns: Readonly<Record<string, string>> = code39Table;
/**
 * Encodes text as Code 39 with start/stop "*" and a narrow gap between characters.
 * Returns bars as [x, width] in narrow-module units (wide = 3) plus the total width,
 * or null when the text has characters Code 39 cannot carry.
 */
export function code39(text: string) {
  const value = text.toUpperCase();
  if (!value || [...value].some(c => c === "*" || !(c in code39Table))) return null;
  const bars: [number, number][] = [];
  let x = 0;
  for (const char of "*" + value + "*") {
    [...code39Table[char]].forEach((element, i) => {
      const width = element === "w" ? 3 : 1;
      if (i % 2 === 0) bars.push([x, width]);
      x += width;
    });
    x += 1;
  }
  return { bars, width: x - 1 };
}
