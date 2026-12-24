// Makes a backup of this browser's study data and puts one back. Everything happens on the device: nothing is uploaded.
import { listSaved, putSaved, type Saved } from "../infographics/store";
import type { Annotation } from "../tutor/annotations";
import { allAnnotations, checkPdf, listFiles, loadFile, putAnnotation, putFile } from "../tutor/readerStore";
import { allClips, putClip, type Clip } from "../tutor/voice";
import { pack, pointAt, readKeys, unpack, writeKeys, type Contents, type Record_, type Span } from "./file";

export async function makeBackup(withBooks: boolean) {
  const parts: Blob[] = [];
  let at = 0;
  const add = (b: Blob): Span => { const s = { at, size: b.size }; parts.push(b); at += b.size; return s; };
  const [files, notes, images, clips] = await Promise.all([listFiles(), allAnnotations(), listSaved(), allClips()]);
  const c: Contents = { made: Date.now(), keys: readKeys(localStorage), notes: notes as unknown as Record_[], images: [], clips: [], books: [] };
  for (const i of images) c.images.push({ ...i, image: { ...add(i.image), type: i.image.type } });
  for (const v of clips) if (v.bytes.byteLength) c.clips.push({ ...v, bytes: add(new Blob([v.bytes])) });
  // One book at a time: its bytes move into a Blob, which the browser can keep on disk.
  for (const f of files) {
    const bytes = withBooks ? (await loadFile(f.id))?.bytes : undefined;
    c.books.push({ id: f.id, name: f.name, size: f.size, added: f.added, ...(bytes?.byteLength ? { bytes: add(new Blob([bytes])) } : {}) });
  }
  return pack(c, parts);
}

/** missing: books the file only names, so their PDFs still have to be added. failed: things this device had no room for. */
export type Restored = { missing: string[]; failed: number };
const kinds = ["highlight", "note", "bookmark", "drawing"];
/** Adds a backup to what is here. Nothing already on the device is changed or removed, so restoring twice is safe. */
export async function restoreBackup(file: Blob): Promise<Restored> {
  const { contents, bytes } = await unpack(file);
  const here = await listFiles(), c = pointAt(contents, here), have = new Set(here.map(f => f.id));
  let failed = 0;
  const put = async (work: () => Promise<unknown>) => { try { await work(); return true; } catch { failed++; return false; } };
  for (const b of c.books) {
    const pdf = have.has(b.id) ? null : bytes(b.bytes);
    if (pdf && await put(async () => { await checkPdf(pdf); await putFile({ id: b.id, name: b.name, size: b.size, added: Number(b.added) || Date.now(), bytes: await pdf.arrayBuffer() }); })) have.add(b.id);
  }
  const old = new Set((await allAnnotations()).map(a => a.id));
  for (const n of c.notes) {
    const a = n as unknown as Annotation, src = (n as { src?: unknown }).src;
    if (old.has(a.id) || !kinds.includes(a.kind) || typeof a.fileId !== "string" || !Number.isSafeInteger(a.page)) continue;
    if (src !== undefined && !(typeof src === "string" && src.startsWith("data:image/"))) continue; // a picture on a page is always inside the file, never a link
    await put(() => putAnnotation(a));
  }
  const pictures = new Set((await listSaved()).map(i => i.id));
  for (const i of c.images) {
    const type = (i.image as { type?: unknown } | undefined)?.type, image = bytes(i.image, /^image\/(png|jpeg|webp|gif)$/.test(String(type)) ? String(type) : "image/png");
    if (image && !pictures.has(i.id) && typeof i.title === "string") await put(() => putSaved({ ...i, image } as unknown as Saved));
  }
  const heard = new Set((await allClips()).map(v => v.id));
  for (const v of c.clips) {
    const sound = bytes(v.bytes);
    if (sound && !heard.has(v.id) && typeof v.fileId === "string") await put(async () => putClip({ ...v, bytes: await sound.arrayBuffer() } as unknown as Clip));
  }
  failed += writeKeys(localStorage, c.keys);
  return { missing: c.books.filter(b => !have.has(b.id)).map(b => b.name.replace(/\.pdf$/i, "")), failed };
}
