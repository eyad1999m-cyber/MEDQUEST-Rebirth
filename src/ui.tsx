import { nextLevelXP } from "./demo";
import { useWallet } from "./wallet";
import { type ReactNode, useRef, useEffect } from "react";
import { X, ArrowRight, LoaderCircle } from "lucide-react";
import { href } from "./navigation";
export function Bar({ value, label }: { value: number; label: string }) {
  return <progress value={value} max="100" aria-label={label} />;
}
export function XP({ xp }: { xp: number }) {
  return (
    <div className="xp">
      <b>{(xp % nextLevelXP).toLocaleString("en-US")}</b> /{" "}
      {nextLevelXP.toLocaleString("en-US")} XP
      <Bar value={(100 * (xp % nextLevelXP)) / nextLevelXP} label="Level progress" />
    </div>
  );
}
export function Coins() {
  const { coins } = useWallet(), n = coins.toLocaleString("en-US");
  return (
    <strong className="row gold" aria-label={`${n} coins`}>
      <i className="coin">✦</i>{n}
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
    <dialog ref={ref} aria-label={title} onClose={close}>
      <div className="split">
        <h2>{title}</h2>
        <button aria-label="Close" onClick={close}>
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
      <LoaderCircle /> Loading…
    </span>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>;
}
