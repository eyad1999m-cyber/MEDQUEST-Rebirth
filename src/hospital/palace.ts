// Memory palaces: a hospital room with one fact on each thing in it. Made to order and kept on the account (migration 0046).
import { nextInterval, type Grade } from "../practice/cards.ts";
import type { DepartmentId } from "./departments.ts";

/** A picture standing on a thing: its middle and width, in the room's own units (1479 × 1352). */
export type Sprite = { src: string; x: number; y: number; w: number };
export type Station = { n: number; at: string; fact: string; picture: string; page: string; sprites: Sprite[]; pin?: [number, number] };
export type Section = { name: string; en: string; where: string; color: string; from: number; to: number };
export type Review = Record<string, { due: number; interval: number }>;
export type Palace = {
  id: string; subject: string; topic: string; title: string; room: DepartmentId; review: Review;
  data: { intro: string; sections: Section[]; stations: Station[] };
};

export const sectionOf = (p: Palace, n: number) => p.data.sections.find(s => n >= s.from && n <= s.to) ?? p.data.sections[0];
/** The stops to walk now, in order: never walked, or their day has come. */
export const dueStations = (p: Palace, now: number) => p.data.stations.filter(s => (p.review[s.n]?.due ?? 0) <= now);
/** The place's own fact and three others in a random order; facts of the same part come first, being the easiest to mix up. */
export function choices(all: Station[], stop: Station, sections: Section[], random = Math.random): Station[] {
  const shuffle = (list: Station[]) => list.map(s => [random(), s] as const).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  const part = sections.find(s => stop.n >= s.from && stop.n <= s.to), near = (s: Station) => !!part && s.n >= part.from && s.n <= part.to;
  const others = shuffle(all.filter(s => s.n !== stop.n));
  return shuffle([stop, ...[...others.filter(near), ...others.filter(s => !near(s))].slice(0, 3)]);
}
/** The review dates after one answer, on the same steps as the flashcards. */
export function rateStation(review: Review, n: number, g: Grade, now: number): Review {
  const interval = nextInterval({ interval: review[n]?.interval ?? 0 }, g);
  return { ...review, [n]: { interval, due: now + interval * 60_000 } };
}
/** Palaces under their subject and topic, A to Z; `room` keeps one room only. */
export function shelves(list: Palace[], room?: DepartmentId) {
  const by = new Map<string, { subject: string; topic: string; palaces: Palace[] }>();
  for (const p of list) if (!room || p.room === room) {
    const key = JSON.stringify([p.subject, p.topic]), shelf = by.get(key) ?? { subject: p.subject, topic: p.topic, palaces: [] };
    shelf.palaces.push(p); by.set(key, shelf);
  }
  return [...by.values()].sort((a, b) => a.subject.localeCompare(b.subject) || a.topic.localeCompare(b.topic));
}
