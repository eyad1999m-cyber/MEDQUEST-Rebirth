// The student's pictures on the account (bucket "pics"). A synced row holds a short name instead of the picture itself.
import type { Annotation } from "../tutor/annotations";
import { supabase } from "./client";
import { print } from "./syncCore";

const UP = "medquest.sync.pics.v1";
const uploaded = () => new Set<string>(JSON.parse(localStorage.getItem(UP) ?? "[]"));
const remember = (up: Set<string>) => localStorage.setItem(UP, JSON.stringify([...up]));
const nameOf = (src: string) => "pic:" + print(src);
const path = (user: string, ref: string) => `${user}/${ref.slice(4)}.jpg`;
const srcs = (a: Annotation) => a.kind === "drawing" && a.src ? [a.src] : a.kind === "note" ? (a.pics ?? []).map(p => p.src) : [];

/** The row as it is sent: names in place of pictures. A page picture that is not on the account yet is not sent at all. */
export function packed(a: Annotation, up = uploaded()): Annotation | null {
  if (a.kind === "drawing" && a.src) return up.has(nameOf(a.src)) ? { ...a, src: nameOf(a.src) } : null;
  if (a.kind !== "note" || !a.pics) return a;
  const pics = a.pics.filter(p => up.has(nameOf(p.src))).map(p => ({ ...p, src: nameOf(p.src) })), { pics: _, ...rest } = a;
  return pics.length ? { ...rest, pics } : rest;
}

/** Puts new pictures on the account. One that is refused (limit reached, too large) stays on this device and is tried again later. */
export async function upload(user: string, notes: Annotation[]) {
  const up = uploaded();
  let refused = false;
  for (const src of notes.flatMap(srcs)) {
    const ref = nameOf(src);
    if (up.has(ref) || !src.startsWith("data:image/jpeg")) continue;
    const sent = await supabase!.storage.from("pics").upload(path(user, ref), await (await fetch(src)).blob(), { contentType: "image/jpeg" });
    if (sent.error && !/exists/i.test(sent.error.message)) { refused = true; continue; }
    up.add(ref); remember(up);
  }
  if (refused) await tidy(user, up);
}

/** Frees the places of pictures the student has since deleted: files older than a day that no row names. */
async function tidy(user: string, up: Set<string>) {
  const [files, rows] = [await supabase!.storage.from("pics").list(user, { limit: 1000 }), await supabase!.from("study_sync").select("data").eq("kind", "note").eq("deleted", false).like("data::text", "%pic:%").limit(1000)];
  if (files.error || rows.error || rows.data.length === 1000) return; // not sure what is still used: delete nothing
  const used = JSON.stringify(rows.data), gone = files.data.filter(f => Date.now() - Date.parse(f.created_at ?? "") > 86400_000 && !used.includes("pic:" + f.name.slice(0, -4)));
  if (!gone.length) return;
  await supabase!.storage.from("pics").remove(gone.map(f => `${user}/${f.name}`));
  for (const f of gone) up.delete("pic:" + f.name.slice(0, -4));
  remember(up);
}

/** A row from the account with its pictures back: from this device when it has them, else downloaded. */
export async function unpacked(user: string, a: Annotation, notes: Annotation[]): Promise<Annotation> {
  const here = new Map(notes.flatMap(srcs).map(s => [nameOf(s), s])), up = uploaded();
  const get = async (ref: string) => {
    if (!ref.startsWith("pic:")) return ref;
    const had = here.get(ref);
    if (had) return had;
    const got = await supabase!.storage.from("pics").download(path(user, ref));
    if (got.error) throw got.error;
    const src = await new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result as string); r.onerror = () => no(r.error); r.readAsDataURL(new Blob([got.data], { type: "image/jpeg" })); });
    up.add(ref); remember(up);
    return src;
  };
  if (a.kind === "drawing" && a.src) return { ...a, src: await get(a.src) };
  if (a.kind !== "note") return a;
  const mine = notes.find(n => n.id === a.id), local = mine?.kind === "note" ? (mine.pics ?? []).filter(p => !up.has(nameOf(p.src))) : [];
  const pics = [...await Promise.all((a.pics ?? []).map(async p => ({ ...p, src: await get(p.src) }))), ...local];
  return pics.length ? { ...a, pics } : a;
}
