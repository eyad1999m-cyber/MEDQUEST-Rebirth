import { useEffect, useState } from "react";
import { QURAN_EVENT, readQuran, saveQuran, type Quran } from "./plan";

/** The saved progress, a way to save it, and whether the last save found no room. It follows changes from the account's other devices. */
export function useQuran() {
  const [q, set] = useState(() => readQuran(localStorage)), [full, setFull] = useState(false);
  useEffect(() => {
    const read = () => set(readQuran(localStorage));
    addEventListener(QURAN_EVENT, read); addEventListener("storage", read);
    return () => { removeEventListener(QURAN_EVENT, read); removeEventListener("storage", read); };
  }, []);
  const save = (next: Quran) => { if (saveQuran(localStorage, next)) { set(next); setFull(false); } else setFull(true); };
  return [q, save, full] as const;
}
