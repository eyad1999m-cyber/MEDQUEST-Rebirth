// The student's infographics on the account (bucket "infographics", migration 0053): the row holds the words, the bucket a JPEG of the picture.
import { listSaved, putSaved, removeSaved, type Saved } from "../infographics/store";
import { supabase } from "./client";
import { bookKey } from "./syncCore";

/** Which copy on the account the picture here is: size is this device's file, v the account's version ("" = refused, tried again later). */
type Places = Record<string, { size: number; v: string }>;
export type SentInfo = Omit<Saved, "image" | "words"> & { v: string };
const PLACES = "medquest.sync.infographics.v1", BUCKET = "infographics", MAX = 1_500_000, SIDE = 2600;
const places = (): Places => { try { return JSON.parse(localStorage.getItem(PLACES) ?? "{}") ?? {}; } catch { return {}; } };
const place = (id: string, at?: Places[string]) => { const all = places(); if (at) all[id] = at; else delete all[id]; localStorage.setItem(PLACES, JSON.stringify(all)); };
const path = (user: string, id: string) => `${user}/${id}.jpg`, safe = (id: string) => /^[\w-]{1,80}$/.test(id);
const refusal = (e: unknown) => { const s = Number((e as { status?: number; statusCode?: string }).status ?? (e as { statusCode?: string }).statusCode); return s >= 400 && s < 500 && s !== 401 && s !== 408 && s !== 429; };

/** As it is sent. v is "" while the picture itself is not on the account: such a row is never sent, it only guards what is here. */
export function sentInfo(x: Saved, all = places()): SentInfo {
  const { image, words: _, ...rest } = x, at = all[x.id];
  return { ...rest, ...(x.link && { link: { ...x.link, fileId: bookKey(x.link.fileId) } }), v: at?.size === image.size ? at.v : "" };
}
/** A picture this device has not tried to send yet. */
export const unsentInfo = (saved: Saved[], all = places()) => saved.some((x) => all[x.id]?.size !== x.image.size);

/** Small enough for the account: at most 2600 px on the long side. null when the picture can't be read or stays too large. */
async function shrink(image: Blob): Promise<Blob | null> {
  if (image.type === "image/jpeg" && image.size <= MAX) return image;
  let bitmap: ImageBitmap;
  try { bitmap = await createImageBitmap(image); } catch { return null; }
  const scale = Math.min(1, SIDE / Math.max(bitmap.width, bitmap.height)), canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#fff"; c.fillRect(0, 0, canvas.width, canvas.height); // a JPEG has no see-through parts
  c.drawImage(bitmap, 0, 0, canvas.width, canvas.height); bitmap.close();
  for (const quality of [0.85, 0.6]) {
    const out = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", quality));
    if (out && out.size <= MAX) return out;
  }
  return null;
}

/** Puts new and changed pictures on the account. A refused one (limit reached, too large) stays on this device only; `again` tries it once more. */
export async function uploadInfo(user: string, saved: Saved[], again: boolean) {
  for (const x of saved) {
    if (!safe(x.id) || sentInfo(x).v || (!again && !unsentInfo([x]))) continue;
    const small = await shrink(x.image);
    if (small) {
      const sent = await supabase!.storage.from(BUCKET).upload(path(user, x.id), small, { contentType: "image/jpeg", upsert: true, cacheControl: "0" });
      if (sent.error && !refusal(sent.error)) throw sent.error; // no internet: the next sync tries again
      if (!sent.error) { place(x.id, { size: x.image.size, v: Date.now().toString(36) }); continue; }
    }
    place(x.id, { size: x.image.size, v: "" });
  }
}

/** Takes one from the account. The better picture of the device that made it stays there. */
export async function takeInfo(user: string, d: SentInfo, here: (fileId: string) => string) {
  if (!safe(d?.id) || !d.v || typeof d.title !== "string" || !Number.isFinite(d.added)) return;
  const mine = (await listSaved()).find((x) => x.id === d.id), { v, ...rest } = d;
  let image = mine && sentInfo(mine).v === v ? mine.image : null;
  if (!image) {
    const got = await supabase!.storage.from(BUCKET).download(path(user, d.id));
    if (got.error) { if (refusal((got.error as { originalError?: unknown }).originalError ?? got.error)) return; throw got.error; } // deleted meanwhile: one missing picture must not stop the rest
    image = new Blob([got.data], { type: "image/jpeg" });
  }
  await putSaved({ ...rest, image, ...(rest.link && { link: { ...rest.link, fileId: here(rest.link.fileId) } }), ...(mine && image === mine.image && mine.words && { words: mine.words }) });
  place(d.id, { size: image.size, v });
}
export const dropInfo = async (id: string) => { await removeSaved(id); place(id); };
/** Frees the places of pictures the student deleted. */
export async function freeInfo(user: string, ids: string[]) {
  const names = ids.filter(safe).map((id) => path(user, id));
  if (names.length) await supabase!.storage.from(BUCKET).remove(names);
  for (const id of ids) place(id);
}
