import { useEffect, useRef, useState } from "react";
import { Archive, Download, Upload } from "lucide-react";
import { tr } from "../i18n";
import { trf } from "../hospital/words";
import type { Restored } from "./backup";
import { backupFile, readDaily, saveBackup, writeDaily, type Ready } from "./daily";

const resultKey = "medquest.backup.result"; // this visit only: the page reloads after a restore, and then says how it went
const readResult = (): Restored | null => { try { const r = JSON.parse(sessionStorage.getItem(resultKey) ?? "null"); sessionStorage.removeItem(resultKey); return Array.isArray(r?.missing) ? r : null; } catch { return null; } };
const size = (n: number) => (n < 1048576 ? Math.max(1, Math.round(n / 1024)) + " KB" : (n / 1048576).toFixed(n < 10485760 ? 1 : 0) + " MB");
const known = ["This is not a MEDQUEST backup file.", "This backup file is damaged or not complete."];

/** Settings: the study data as one file to keep, and back from it. */
export function BackupCard() {
  const [books, setBooks] = useState(true), [busy, setBusy] = useState<"" | "make" | "restore">(""), [error, setError] = useState("");
  const [ready, setReady] = useState<Ready | null>(null), [daily, setDaily] = useState(() => readDaily()), [done, setDone] = useState<Restored | null>(null), pick = useRef<HTMLInputElement>(null);
  useEffect(() => { const r = readResult(); if (r) setDone(r); }, []);
  useEffect(() => () => { if (ready) URL.revokeObjectURL(ready.url); }, [ready]);
  // Counts from now, so turning it on or moving the time never asks for a file at once.
  const change = (at: string | null) => { const d = at ? { at, last: Date.now() } : null; writeDaily(d); setDaily(d); };
  async function make() {
    setBusy("make"); setError(""); setDone(null); setReady(null);
    try {
      setReady(await backupFile(books));
    } catch { setError("The backup could not be made. This device may be low on space: try without the books."); }
    setBusy("");
  }
  async function restore(file: File) {
    setBusy("restore"); setError(""); setDone(null);
    try {
      const r = await (await import("./backup")).restoreBackup(file);
      sessionStorage.setItem(resultKey, JSON.stringify(r));
      location.reload(); // open pages still hold the old lists and would write them back
    } catch (e) { setError(known.includes((e as Error).message) ? (e as Error).message : "The backup could not be restored. Nothing on this device was removed."); setBusy(""); }
  }
  return (
    <article className="settings-sound set-backup">
      <h3 className="row"><Archive /> {tr("Backup of your study data")}</h3>
      <p className="avatar-note">{tr("Your books, highlights, notebooks, flashcards, questions and plans live on this device only. Keep a copy in one file, and bring it back here or on another device.")}</p>
      <label className="row"><input type="checkbox" checked={books} disabled={!!busy} onChange={e => { setBooks(e.target.checked); setReady(null); }} /> {tr("Include the book files (a bigger file)")}</label>
      <div className="row">
        <button className="action" disabled={!!busy} onClick={make}><Archive /> {tr(busy === "make" ? "Preparing…" : "Make a backup")}</button>
        <button disabled={!!busy} onClick={() => pick.current?.click()}><Upload /> {tr(busy === "restore" ? "Restoring…" : "Restore from a file")}</button>
        <input ref={pick} type="file" hidden aria-label={tr("Restore from a file")} onChange={e => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void restore(f); }} />
      </div>
      {ready && <p role="status"><a className="action" href={ready.url} download={ready.file.name} onClick={e => { e.preventDefault(); void saveBackup(ready); }}><Download /> {trf("Save the file ({s})", { s: size(ready.file.size) })}</a></p>}
      <label className="row"><input type="checkbox" checked={!!daily} onChange={e => change(e.target.checked ? "23:00" : null)} /> {tr("A backup every day")}</label>
      {daily && <>
        <label className="row">{tr("Time")} <input type="time" value={daily.at} onChange={e => { if (e.target.value) change(e.target.value); }} /></label>
        <p className="avatar-note">{tr("After this time, when MEDQUEST is open or the next time you open it, the file gets ready by itself. A computer downloads it alone; a phone or tablet asks you to press Save. Book files are not in the daily one: make one full backup with the books too.")}</p>
      </>}
      {error && <p role="alert">{tr(error)}</p>}
      {done && <div role="status">
        <p><b>{tr(done.failed ? "Restored, but this device had no room for everything. Free some space and restore the same file again." : "Your study data is back.")}</b></p>
        {!!done.missing.length && <p>{tr("These books are not in the file. Add their PDFs in the Library and their highlights and lectures come back by themselves:")} <span data-own>{done.missing.join(", ")}</span></p>}
      </div>}
      <p className="avatar-note">{tr("Restoring only adds what is missing here; it never deletes or replaces. Coins, XP and game progress are not in the file.")}</p>
    </article>
  );
}
