// Progress reset for every account (owner, 2026-12-21). The server's progress_epoch() names the latest reset;
// a device that has not applied it yet clears its own progress once. Since 2026-12-22 (owner) books, flashcards,
// question books and study plans go too. The student card, friends, infographics and settings stay.
// v2: a tab still running the version before books were included saves v1 without clearing them.
export const resetKey = "medquest.reset.v2";
const keys = [
  "wallet.v1", "rewards.v1", "ach.v1", "items.v1", "cosmetics.v1", "desk.v1", "answers.v1", "activity.v1",
  "bestiary.v1", "battle.record.v1", "revenge.v1", "daily.v1", "daily.days.v1", "missions.v1", "levelseen.v1",
  "studyrewards.v1", "studytotals.v1", "topicmarks.v1", "gift.v1", "gift.campus.v1", "gift.campus.seen.v1",
  "hospital.v1", "hospital.history.v1", "hospital.departments.v1", "hospital.look.v1", "hospital.room.v1", "hospital.devices.v1", "hospital.sky.v1", "coins.account.v1",
  "focus.used.v1", "lab.run.v1", "room.held.v1", "social.v1", "room.potions", "room.done", "theme.unlocked", "tour.v1", "avatar.v1",
  "library.v1", "book.v1", "reader.state.v1", "pagetime.v1", "topiclinks.v1", "qbank.v5", "practice.v1", "planner.v1",
  "flashcards.v1", "flashcards.decks.v1", "flashcards.lastdeck", "flashcards.closed.v1", "flashcards.reminder.v1", "flashcards.notified.v1",
].map((k) => "medquest." + k);
// Focus samples also give the coins (src/economy/wallet.ts), so they go too.
const prefixes = ["medquest.focus.sample.v1.", "medquest.focus.position.v1."];

// Book files and notes (src/tutor/readerStore.ts) and the OCR cache: emptied, not deleted, so an open reader can't block it.
const stores: [db: string, names: string[]][] = [["medquest-reader", ["files", "annotations"]], ["medquest-ocr", ["pages"]]];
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

/** Clears this device's progress and study content once per server epoch; true when it did (the page should reload).
 *  The epoch is saved only after everything is gone, so a reload in the middle runs it again; anything added after that stays. */
export async function applyReset(storage: Storage, epoch: unknown, idb = typeof indexedDB !== "undefined") {
  if (typeof epoch !== "string" || !epoch || storage.getItem(resetKey) === epoch) return false;
  // Book files first: if that fails nothing else is touched, and it is tried again next time.
  if (idb) await Promise.all(stores.map(([db, names]) => empty(db, names)));
  // From here to the end without a pause, so an open page can't write old things back in between.
  const doomed: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (k && (keys.some((d) => k === d || k.startsWith(d + ".")) || prefixes.some((p) => k.startsWith(p)))) doomed.push(k); // "key.<user>": another account's hospital put aside (switchHospital)
  }
  for (const k of doomed) storage.removeItem(k);
  storage.setItem(resetKey, epoch);
  return true;
}
