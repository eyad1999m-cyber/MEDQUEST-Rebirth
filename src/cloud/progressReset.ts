// Progress reset for every account (owner, 2026-12-22): every student starts like a brand-new account used for
// the first time. The server's progress_epoch() names the latest reset; a device that has not applied it yet
// clears all its MEDQUEST data once, except what is kept below. The account (sign-in, student number, card details),
// friends and blocks live on the server and stay; the sign-in key (sb-*) is not a medquest.* key.
// v2: a tab still running the version before books were included saves v1 without clearing them.
const resetKey = "medquest.reset.v2";
// One student's reset (migration 0038) is marked under its own key, so another account on the same device is not cleared by switching.
const oneKey = "medquest.reset.student-", markKey = (epoch: string) => (epoch.startsWith("student-") ? "medquest.reset." + epoch : resetKey);
export const isResetKey = (key: string | null) => key === resetKey || !!key?.startsWith(oneKey);
/** Whether this device already applied this reset. */
export const resetApplied = (storage: Pick<Storage, "getItem">, epoch: string) => storage.getItem(markKey(epoch)) === epoch;
/** Kept: the language, the owner's Quran progress, the offline and device-notification switches, and the rate-limit marks (feedback, free AI questions) so a reset can't be used to get round them.
 *  Settings such as theme, sound and mute go on purpose: a new account starts with the defaults. */
const kept = ["lang", "noor.v1", "quran.v1", "offline.v1", "push.v1", "feedback.sent", "feedback.min", "ai.free-usage.v1", "piper.ready.v2"].map((k) => "medquest." + k);

// Book files and notes (src/tutor/readerStore.ts), voice recordings, the OCR cache and saved infographics: emptied, not deleted, so an open page can't block it.
const stores: [db: string, names: string[]][] = [["medquest-reader", ["files", "annotations"]], ["medquest-voice", ["clips"]], ["medquest-ocr", ["pages"]], ["medquest-infographics", ["images"]]];
function empty(db: string, names: string[]) {
  return new Promise<void>((done, fail) => {
    const req = indexedDB.open(db);
    req.onupgradeneeded = () => req.transaction!.abort(); // never made on this device: nothing to empty, and don't create it here
    req.onerror = () => (req.error?.name === "AbortError" ? done() : fail(req.error));
    req.onsuccess = () => {
      const d = req.result, have = names.filter((n) => d.objectStoreNames.contains(n));
      if (!have.length) return d.close(), done();
      const tx = d.transaction(have, "readwrite");
      have.forEach((n) => tx.objectStore(n).clear());
      tx.oncomplete = () => (d.close(), done());
      tx.onerror = tx.onabort = () => (d.close(), fail(tx.error));
    };
  });
}

/** Clears this device's MEDQUEST data once per server epoch; true when it did (the page should reload).
 *  The epoch is saved only after everything is gone, so a reload in the middle runs it again; anything added after that stays. */
export async function applyReset(storage: Storage, epoch: unknown, idb = typeof indexedDB !== "undefined") {
  if (typeof epoch !== "string" || !epoch || resetApplied(storage, epoch)) return false;
  // Book files first: if that fails nothing else is touched, and it is tried again next time.
  if (idb) await Promise.all(stores.map(([db, names]) => empty(db, names)));
  // From here to the end without a pause, so an open page can't write old things back in between.
  const doomed: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (k?.startsWith("medquest.") && !kept.includes(k) && !isResetKey(k)) doomed.push(k);
  }
  for (const k of doomed) storage.removeItem(k);
  const tab = globalThis.sessionStorage; // this visit's open deck, map and the like
  if (tab) for (const k of Object.keys(tab)) if (k.startsWith("medquest.")) tab.removeItem(k);
  storage.setItem(markKey(epoch), epoch);
  return true;
}
