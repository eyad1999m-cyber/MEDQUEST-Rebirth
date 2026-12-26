import { useEffect, useState, type ButtonHTMLAttributes } from "react";
import { tr } from "./i18n";

/** A button that deletes: the first press only asks, a second one within 3 seconds does it. */
export function Twice({ onSure, children, ...rest }: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onClick"> & { onSure: () => void }) {
  const [asked, setAsked] = useState(false);
  useEffect(() => { if (!asked) return; const t = setTimeout(() => setAsked(false), 3000); return () => clearTimeout(t); }, [asked]);
  return <button type="button" {...rest} data-asked={asked || undefined} style={asked ? { ...rest.style, background: "#c62f43", color: "#fff" } : rest.style}
    onClick={() => { if (asked) { setAsked(false); onSure(); } else setAsked(true); }}>{asked ? tr("Tap again to delete") : children}</button>;
}
