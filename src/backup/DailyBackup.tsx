import { useEffect, useState } from "react";
import { Archive, Download, X } from "lucide-react";
import { tr } from "../i18n";
import { backupFile, dailyDue, readDaily, saveBackup, touch, writeDaily, type Ready } from "./daily";

const saved = () => { const d = readDaily(); if (d) writeDaily({ ...d, last: Date.now() }); };

/** Makes the daily backup when its time has come: a computer downloads it alone, a phone or tablet needs one press. */
export function DailyBackup() {
  const [ready, setReady] = useState<Ready | null>(null), [failed, setFailed] = useState(false);
  useEffect(() => {
    let busy = false; // stays true after one try: a closed card or a failure waits for the next visit
    const look = async () => {
      if (busy || document.hidden || !dailyDue(readDaily())) return;
      busy = true;
      try {
        const file = await backupFile(false);
        if (touch()) return setReady(file);
        if (dailyDue(readDaily())) { saved(); await saveBackup(file); } // asked again: another tab may have saved it meanwhile
        setTimeout(() => URL.revokeObjectURL(file.url), 60_000);
        busy = false;
      } catch { setFailed(true); }
    };
    void look();
    const timer = setInterval(look, 60_000);
    document.addEventListener("visibilitychange", look);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", look); };
  }, []);
  if (!ready && !failed) return null;
  const close = () => { if (ready) URL.revokeObjectURL(ready.url); setReady(null); setFailed(false); };
  return (
    <div className="toast-area daily-backup" role="status">
      <div className="notice toast plan">
        <span className="notice-icon"><Archive /></span>
        <span className="notice-text"><b>{tr("Today's backup")}</b><small>{tr(ready ? "The file is ready. Press Save, then Save to Files." : "The daily backup could not be made. Try it from Settings.")}</small></span>
        {ready && <button className="action" onClick={async () => { if (await saveBackup(ready)) { saved(); setReady(null); } }}><Download /> {tr("Save")}</button>}
        <button aria-label={tr("Close")} onClick={close}><X /></button>
      </div>
    </div>
  );
}
