// Framework-free retry for dynamic imports, so a brief network failure while a
// lazy chunk downloads does not surface as an error.
export const retryDelays = [400, 1200] as const;

/**
 * Chromium and Firefox remember a failed dynamic import for the life of the
 * page and never request that URL again. Their error message names the chunk,
 * so a retry can request the same file with a cache-busting query instead.
 * Returns null when the message has no URL (for example Safari).
 */
export function failedModuleUrl(error: unknown): string | null {
  const message = error instanceof Error ? error.message : String(error);
  const match = message.match(/(https?:\/\/[^\s?#"']+\.m?js)/);
  return match ? match[1] : null;
}

export async function importWithRetry<T>(
  load: () => Promise<T>,
  delays: readonly number[] = retryDelays,
  wait: (ms: number) => Promise<void> = (ms) =>
    new Promise((resolve) => setTimeout(resolve, ms)),
  reimport: (url: string) => Promise<T> = (url) =>
    import(/* @vite-ignore */ url) as Promise<T>,
): Promise<T> {
  let url: string | null = null;
  for (let attempt = 0; ; attempt++) {
    try {
      return url
        ? await reimport(`${url}?retry=${Date.now().toString(36)}-${attempt}`)
        : await load();
    } catch (error) {
      url ??= failedModuleUrl(error);
      if (attempt >= delays.length) throw error;
      await wait(delays[attempt]);
    }
  }
}

const RELOADED = "medquest.reloaded"; // session storage: when this tab last reloaded for a new version
/**
 * A deploy replaces the chunk files, so a page opened before it can't load the rest of itself. True once when the site
 * now serves another version than this page's: only a reload helps then. Not again within a minute, so it can't loop
 * while a deploy is still spreading.
 */
export async function outdated(entry = document.querySelector<HTMLScriptElement>('script[type="module"][src*="/assets/"]')?.getAttribute("src"), now = Date.now()) {
  try {
    if (!entry || now - Number(sessionStorage.getItem(RELOADED) ?? 0) < 60_000) return false;
    const page = await fetch("/", { cache: "no-store" }), html = await page.text();
    if (!page.ok || !html.includes("/assets/") || html.includes(entry)) return false;
    sessionStorage.setItem(RELOADED, String(now));
    return true;
  } catch { return false; } // no network, or no storage to stop a loop with
}

/**
 * React.lazy keeps a rejected import forever. This holder creates a fresh
 * lazy component on reset, so a manual retry downloads the chunk again.
 */
export function retryable<C>(create: () => C) {
  let current = create();
  return {
    get current() {
      return current;
    },
    reset() {
      current = create();
    },
  };
}
