import { useState } from "react";
import { BellRing, Play } from "lucide-react";
import { tr } from "../i18n";
import { pushOn, tryPush, turnPushOff, turnPushOn } from "./push";
import { playNotice } from "./sounds";

const says = {
  on: "On. Your reminders reach this device with MEDQUEST closed.",
  denied: "Notifications are blocked. Allow them for MEDQUEST in the device settings.",
  missing: "On an iPad or iPhone: Share, then Add to Home Screen, open MEDQUEST from there and switch this on.",
  failed: "That didn't work. Check your internet and try again.",
  trial: "Coming in 10 seconds. Leave MEDQUEST now to hear it.",
};
/** Settings: notifications on the device itself, and what each of MEDQUEST's own sounds is like. */
export function PushCard() {
  const [on, setOn] = useState(pushOn), [say, setSay] = useState<keyof typeof says | "">(""), [busy, setBusy] = useState(false);
  const run = async (work: () => Promise<keyof typeof says | "">) => { setBusy(true); try { setSay(await work()); } catch { setSay("failed"); } setOn(pushOn()); setBusy(false); };
  return (
    <article className="settings-sound">
      <h3 className="row"><BellRing /> {tr("Notifications on this device")}</h3>
      <p className="avatar-note">{tr("Study Plan at your reminder time, the focus timer and the break when they end, and flashcards to review, also with MEDQUEST closed.")}</p>
      <div className="row">
        {on ? <>
          <button className="action" disabled={busy} onClick={() => run(async () => ((await tryPush()) ? "trial" : "failed"))}>{tr("Send me a trial")}</button>
          <button disabled={busy} onClick={() => run(async () => { await turnPushOff(); return ""; })}>{tr("Turn off")}</button>
        </> : <button className="action" disabled={busy} onClick={() => run(turnPushOn)}>{tr("Turn on")}</button>}
      </div>
      {say && <p role="status">{tr(says[say])}</p>}
      <p className="avatar-note">{tr("With MEDQUEST open you hear these. With it closed, the device plays its own notification sound.")}</p>
      <div className="row">
        {([["plan", "Study Plan"], ["timer", "Focus timer"], ["break", "Break over"], ["cards", "Flashcards"]] as const).map(([kind, name]) => <button key={kind} onClick={() => playNotice(kind)}><Play /> {tr(name)}</button>)}
      </div>
    </article>
  );
}
