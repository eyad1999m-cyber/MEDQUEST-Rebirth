// The daily backup: when it is due, and the file it saves. A site can't run while closed, so it is made after the chosen time,
// at once when the site is open, else the next time it opens.
export type Daily = { /** "HH:MM" on this device's clock */ at: string; /** when the last one was saved, or when this was turned on */ last: number };
export const DAILY = "medquest.backup.daily.v1";
export function readDaily(storage: Pick<Storage, "getItem"> = localStorage): Daily | null {
  try { const d = JSON.parse(storage.getItem(DAILY) ?? "null"); return /^([01]\d|2[0-3]):[0-5]\d$/.test(d?.at) && Number.isFinite(d.last) ? d : null; } catch { return null; }
}
export function writeDaily(d: Daily | null) {
  try { if (d) localStorage.setItem(DAILY, JSON.stringify(d)); else localStorage.removeItem(DAILY); } catch { /* storage full: it asks again next time */ }
}
/** Whether the chosen time has come round since the last backup. */
export function dailyDue(d: Daily | null, now = new Date()) {
  if (!d) return false;
  const [h, m] = d.at.split(":").map(Number), turn = new Date(now);
  turn.setHours(h, m, 0, 0);
  if (turn > now) turn.setDate(turn.getDate() - 1);
  return d.last < turn.getTime();
}

export type Ready = { file: File; url: string };
export async function backupFile(books: boolean): Promise<Ready> {
  const blob = await (await import("./backup")).makeBackup(books), d = new Date();
  const file = new File([blob], `medquest-backup-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}.medquest`, { type: "application/octet-stream" });
  return { file, url: URL.createObjectURL(file) };
}
export const touch = () => matchMedia("(pointer: coarse)").matches;
/** Saves the file; false when the student closed the share sheet. */
export async function saveBackup({ file, url }: Ready) {
  // A site on the iPhone or iPad Home Screen can't download: the share sheet has Save to Files, and it opens only from a press.
  if (touch() && navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file] }).then(() => true, () => false);
  const a = document.createElement("a");
  a.href = url; a.download = file.name; a.click();
  return true;
}
