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
