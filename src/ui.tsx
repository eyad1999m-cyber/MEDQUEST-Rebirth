import { levelOf } from "./levels";
import { type ReactNode, useRef, useEffect, useState } from "react";
import { readSamples } from "./focus/samples";
import { balance, WALLET_EVENT } from "./economy/wallet";
import { X, ArrowRight, LoaderCircle } from "lucide-react";
import { href } from "./navigation";
import { tr } from "./i18n";
export function Bar({ value, label }: { value: number; label: string }) {
  return <progress value={value} max="100" aria-label={label} />;
}
export function XP({ xp }: { xp: number }) {
  const { into, size, fraction } = levelOf(xp);
  return (
    <div className="xp">
      {size ? <bdi dir="ltr"><b>{into.toLocaleString("en-US")}</b> / {size.toLocaleString("en-US")} XP</bdi> : <b>{tr("MAX LEVEL")}</b>}
      <Bar value={100 * fraction} label="Level progress" />
    </div>
  );
}
const readBalance = () => { try { return balance(localStorage, readSamples(localStorage)); } catch { return 0; } };
/** The live coin balance: coins earned from focus sessions minus coins spent. */
export function useBalance() {
  const [coins, setCoins] = useState(readBalance);
  useEffect(() => {
    const refresh = () => setCoins(readBalance());
    const events = ["storage", "hashchange", "focus", WALLET_EVENT];
    events.forEach(e => window.addEventListener(e, refresh));
    const tick = setInterval(refresh, 15000); // a session finished on this page saves no event
    return () => { events.forEach(e => window.removeEventListener(e, refresh)); clearInterval(tick); };
  }, []);
  return coins;
}
export function Coins() {
  const coins = useBalance().toLocaleString("en-US");
  return (
    <strong className="row gold" aria-label={`${coins} coins`}>
      <i className="coin">✦</i>{coins}
    </strong>
  );
}
export function Action({ to, children }: { to: string; children: ReactNode }) {
  return (
    <a className="action row" href={href(to)}>
      {children}
      <ArrowRight />
    </a>
  );
}
export function Modal({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    // React bubbles a nested dialog's close (a book opened inside this one) up to here.
    <dialog ref={ref} aria-label={title} onClose={(e) => e.target === e.currentTarget && close()}>
      <div className="split">
        <h2>{title}</h2>
        <button aria-label={tr("Close")} onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Loading() {
  return (
    <span role="status">
      <LoaderCircle /> {tr("Loading…")}
    </span>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>;
}

// Loading placeholder: grey rows in the final list layout instead of a bare "Loading…" line.
export function Skeleton({ label, rows = 4 }: { label: string; rows?: number }) {
  return (
    <div className="skel" role="status" aria-label={label}>
      {Array.from({ length: rows }, (_, i) => <i key={i} style={{ width: `${92 - (i % 3) * 14}%` }} />)}
    </div>
  );
}
