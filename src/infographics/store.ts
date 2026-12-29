// Saved infographics: images in this browser's IndexedDB, each linked to a book topic.
import type { Book, BookTopic } from "../bookTopics";
import type { OcrWord } from "../tutor/ocr";
import { bumpMax } from "../achievements/engine.ts";
import { deviceDb } from "../deviceDb.ts";
import { markGone } from "../cloud/syncGone.ts";

/** The book topic an infographic belongs to, copied so renaming topics later does not lose it. */
export type Link = { fileId: string; fileName: string; topicId: string; topic: string; page: number };
/** A bar that hides part of the infographic until the student peeks; as shares of the picture's width and height. */
export type Cover = { x: number; y: number; w: number; h: number };
export type Saved = { id: string; title: string; image: Blob; added: number; link?: Link; covers?: Cover[]; words?: OcrWord[] }; // words: the text once read from the picture, so it is read only once

export const MAX_BYTES = 15 * 1048576;
const db = deviceDb("medquest-infographics", (d) => { d.createObjectStore("images", { keyPath: "id" }); });
const run = <T>(mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T>) => db("images", mode, work);
export const listSaved = () => run<Saved[]>("readonly", s => s.getAll()).then(all => all.sort((a, b) => b.added - a.added));
export const putSaved = (x: Saved) => run("readwrite", s => s.put(x)).then(async r => { bumpMax(localStorage, "info.saved", (await listSaved()).length); return r; });
export const removeSaved = (id: string) => run("readwrite", s => s.delete(id));
/** The student pressed delete: it goes on every device. */
export const deleteSaved = (id: string) => removeSaved(id).then(() => markGone(localStorage, "infographic", [id]));

export const linkTo = (book: Book, t: BookTopic): Link => ({ fileId: book.fileId, fileName: book.fileName, topicId: t.id, topic: t.title, page: t.from });
export const newId = () => "IG-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/** Saved infographics grouped by book, then topic; unlinked ones last under "Other". */
export function grouped(items: Saved[]) {
  const books = new Map<string, { name: string; topics: Map<string, { link?: Link; items: Saved[] }> }>();
  for (const x of items) {
    const bk = x.link?.fileId ?? "", tk = x.link?.topicId ?? "";
    if (!books.has(bk)) books.set(bk, { name: x.link ? x.link.fileName.replace(/\.pdf$/i, "") : "Other", topics: new Map() });
    const topics = books.get(bk)!.topics;
    if (!topics.has(tk)) topics.set(tk, { link: x.link, items: [] });
    topics.get(tk)!.items.push(x);
  }
  return [...books.entries()].sort(([a, x], [b, y]) => (!a ? 1 : !b ? -1 : x.name.localeCompare(y.name)))
    .map(([, b]) => ({ name: b.name, // inside a topic by name ("2" before "10"), so a numbered set is studied in order
      topics: [...b.topics.values()].sort((x, y) => (x.link?.page ?? 1e9) - (y.link?.page ?? 1e9)).map(t => ({ ...t, items: [...t.items].sort((x, y) => x.title.localeCompare(y.title, undefined, { numeric: true }) || x.added - y.added) })) }));
}
