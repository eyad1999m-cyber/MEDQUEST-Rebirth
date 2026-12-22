/** True when the password is in a public breach list (haveibeenpwned). Only the first 5 characters of its SHA-1 leave the browser. */
export async function leaked(password: string) {
  try {
    const sum = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(password));
    const hex = [...new Uint8Array(sum)].map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
    const r = await fetch(`https://api.pwnedpasswords.com/range/${hex.slice(0, 5)}`, { signal: AbortSignal.timeout(4000) });
    return r.ok && (await r.text()).split(/\r?\n/).some((l) => l.startsWith(hex.slice(5) + ":"));
  } catch { return false; } // the list is unreachable: never block sign-up on it
}
