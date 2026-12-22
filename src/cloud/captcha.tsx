import { useEffect, useRef } from "react";

// Cloudflare Turnstile site key (public). Empty = no check shown. Order matters: ship the key first,
// then turn on CAPTCHA in Supabase (Authentication > Attack Protection), or email sign-in breaks.
export const captchaKey = "0x4AAAAAAG8LZMofoTLXZtiK";

type Turnstile = {
  render(el: HTMLElement, o: { sitekey: string; callback(token: string): void; "expired-callback"(): void; "error-callback"(): void }): string;
  remove(id: string): void;
};
const api = () => (window as unknown as { turnstile?: Turnstile }).turnstile;

let loading: Promise<void> | undefined;
const load = () => (loading ??= new Promise<void>((ok, fail) => {
  const s = document.createElement("script");
  s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
  s.onload = () => ok();
  s.onerror = () => { loading = undefined; s.remove(); fail(new Error("blocked")); };
  document.head.append(s);
}));

/** "Are you human" check. A token works once: remount (new key) after every try. */
export function Captcha({ onToken, onFail }: { onToken: (token: string) => void; onFail: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let id: string | undefined, live = true;
    load().then(() => {
      if (live && box.current) id = api()?.render(box.current, { sitekey: captchaKey, callback: onToken, "expired-callback": () => onToken(""), "error-callback": onFail });
    }).catch(() => live && onFail());
    return () => { live = false; if (id) api()?.remove(id); };
  }, []);
  return <div ref={box} />;
}
