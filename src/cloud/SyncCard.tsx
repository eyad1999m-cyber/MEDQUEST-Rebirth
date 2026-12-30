import { useEffect, useState } from "react";
import { CloudUpload } from "lucide-react";
import { tr } from "../i18n";
import type { SyncState } from "./studySync";

/** Settings: when the student's writing was last saved on the account. */
export function SyncCard() {
  const [state, setState] = useState<SyncState>({ at: 0, error: "" }), [busy, setBusy] = useState(false);
  useEffect(() => {
    let off = () => {};
    void import("./studySync").then(m => {
      const read = () => setState(m.syncState());
      read();
      addEventListener(m.SYNC_EVENT, read);
      off = () => removeEventListener(m.SYNC_EVENT, read);
    });
    return () => off();
  }, []);
  const why = { failed: "Could not save on the account just now. Nothing on this device was lost.", full: "Your space on the account is full. Everything is still on this device.",
    other: "This device holds another student's work, so it is not copied to your account.", "": "" }[state.error];
  return (
    <article className="settings-sound">
      <h3 className="row"><CloudUpload /> {tr("Saved on your account")}</h3>
      <p className="avatar-note">{tr("Questions, flashcards, highlights, notes, bookmarks, writing, study plans, missions, closed notifications, infographics, XP, coins, study hours and shop items follow your account to any device. Books and recordings stay on this device.")}</p>
      <p role="status">{why ? tr(why) : state.at ? `${tr("Last saved")}: ${new Date(state.at).toLocaleString()}` : tr("Not saved yet.")}</p>
      <div className="row"><button className="action" disabled={busy} onClick={() => { setBusy(true); void import("./studySync").then(m => m.sync()).finally(() => setBusy(false)); }}><CloudUpload /> {tr("Save now")}</button></div>
    </article>
  );
}
