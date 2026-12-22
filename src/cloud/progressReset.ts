// Progress reset for every account (owner, 2026-12-21). The server's progress_epoch() names the latest reset;
// a device that has not applied it yet clears its own progress once. Study content (books, decks, plans,
// practice questions, notes), the student card, look and settings stay.
const seen = "medquest.reset.v1";
export const tourAgain = "medquest.tour.again";
const keys = [
  "wallet.v1", "rewards.v1", "ach.v1", "items.v1", "cosmetics.v1", "desk.v1", "answers.v1", "activity.v1",
  "bestiary.v1", "battle.record.v1", "revenge.v1", "daily.v1", "daily.days.v1", "missions.v1", "levelseen.v1",
  "studyrewards.v1", "studytotals.v1", "topicmarks.v1", "gift.v1", "gift.campus.v1", "gift.campus.seen.v1",
  "hospital.v1", "hospital.history.v1", "hospital.departments.v1", "hospital.look.v1", "hospital.room.v1", "hospital.devices.v1", "hospital.sky.v1", "coins.account.v1",
  "focus.used.v1", "lab.run.v1", "room.held.v1", "social.v1", "room.potions", "room.done", "theme.unlocked", "tour.v1", "avatar.v1",
].map((k) => "medquest." + k);
// Focus samples also give the coins (src/economy/wallet.ts), so they go too.
const prefixes = ["medquest.focus.sample.v1.", "medquest.focus.position.v1."];

/** Clears this device's progress once per server epoch; true when it did (the page should reload). */
export function applyReset(storage: Storage, epoch: unknown) {
  if (typeof epoch !== "string" || !epoch || storage.getItem(seen) === epoch) return false;
  const doomed: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (k && (keys.some((d) => k === d || k.startsWith(d + ".")) || prefixes.some((p) => k.startsWith(p)))) doomed.push(k); // "key.<user>": another account's hospital put aside (switchHospital)
  }
  for (const k of doomed) storage.removeItem(k);
  storage.setItem(tourAgain, "1"); // the student starts again with the tour (CardSetup, once the card is loaded)
  storage.setItem(seen, epoch);
  return true;
}
