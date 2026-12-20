// Builds the app into a temporary folder and checks the lazy-loading layout.
// 1. Each lazy feature may only import chunks the page loads up front. A chunk
//    fetched later and shared by lazy features would stay failed in the browser's
//    module map after a network drop, and Retry could not recover it.
// 2. Optional browser check: lazy JavaScript downloads fail, the connection
//    returns, and Retry loads the feature without a page reload. Runs when
//    Playwright can start Chromium, or MEDQUEST_BROWSER names a Chromium-based
//    browser executable; otherwise it is skipped with a message.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { build, loadEnv, preview } from "vite";

const root = fileURLToPath(new URL("..", import.meta.url));
const outDir = mkdtempSync(join(tmpdir(), "medquest-lazy-"));
try {
  const result = await build({ root, logLevel: "silent", build: { outDir, emptyOutDir: true } });
  const chunks = (Array.isArray(result) ? result : [result]).flatMap((r) => r.output).filter((f) => f.type === "chunk");
  const byFile = new Map(chunks.map((c) => [c.fileName, c]));
  const closure = (start) => {
    const seen = new Set();
    const visit = (file) => { if (seen.has(file)) return; seen.add(file); byFile.get(file).imports.forEach(visit); };
    visit(start);
    return seen;
  };
  const entries = chunks.filter((c) => c.isEntry);
  assert.equal(entries.length, 1, "one entry chunk");
  const initial = closure(entries[0].fileName);
  const lazy = chunks.filter((c) => c.isDynamicEntry && !initial.has(c.fileName));
  const lazyNames = lazy.map((c) => c.name).sort();
  // Account only loads behind the Supabase env check, so a build without those variables leaves it out.
  const env = loadEnv("production", root, "VITE_SUPABASE_"), accounts = env.VITE_SUPABASE_URL && env.VITE_SUPABASE_PUBLISHABLE_KEY ? ["Account"] : [];
  assert.deepEqual(lazyNames, [...accounts, "Battle", "Defuse", "FocusLaboratory", "Game", "Revenge", "ort.min", "pdf", "pdf.worker.min", "piper-DeOu3H9E", "src", "tesseract-core-simd-lstm.wasm", "vits-web", "worker.min"], "Account (with Supabase), Monster Battle, Bomb Defusal, Revenge Mode, Desk Rush and Focus Lab and the PDF engine stay lazy");
  for (const chunk of lazy) {
    const late = [...closure(chunk.fileName)].filter((f) => f !== chunk.fileName && !initial.has(f));
    assert.deepEqual(late, [], `${chunk.name} must only import chunks loaded with the page`);
  }
  const stray = chunks.filter((c) => !initial.has(c.fileName) && !lazy.includes(c)).map((c) => c.fileName);
  assert.deepEqual(stray, [], "no chunk is shared only between lazy features");

  let chromium;
  try { ({ chromium } = await import("playwright")); } catch {}
  let browser;
  if (chromium) {
    try { browser = await chromium.launch({ headless: true, executablePath: process.env.MEDQUEST_BROWSER || undefined }); } catch {}
  }
  if (!browser) {
    console.log("lazy-chunks: chunk layout checked; browser retry check skipped (no Chromium; set MEDQUEST_BROWSER to a Chromium-based browser).");
  } else {
    const server = await preview({ root, logLevel: "silent", build: { outDir }, preview: { host: "127.0.0.1", port: 0 } });
    const base = server.resolvedUrls.local[0].replace(/\/$/, "");
    const initialFiles = [...initial].map((f) => f.split("/").pop());
    try {
      const features = [
        ["#focus-lab", "Focus Laboratory could not load", (p) => p.getByRole("timer").first().waitFor({ timeout: 8000 })],
        ["#game-arena", "Desk Rush could not load", (p) => p.getByText("Play Desk Rush").waitFor({ timeout: 8000 })],
      ];
      for (const [hash, failure, ready] of features) {
        const context = await browser.newContext();
        const page = await context.newPage();
        let offline = true, navigations = 0, requests = 0;
        page.on("framenavigated", (f) => { if (f === page.mainFrame()) navigations++; });
        await context.route(/\/assets\/[^/?]+\.js(\?.*)?$/, (route) => {
          const file = route.request().url().split("/assets/")[1].split("?")[0];
          if (initialFiles.includes(file)) return route.continue();
          requests++;
          return offline ? route.abort("internetdisconnected") : route.continue();
        });
        await page.goto(`${base}/${hash}`);
        await page.getByRole("heading", { name: failure }).waitFor({ timeout: 10000 });
        const settled = requests;
        await page.waitForTimeout(2500);
        assert.equal(requests, settled, `${hash}: no further downloads after the failure panel`);
        offline = false;
        const before = navigations;
        await page.getByRole("main").getByRole("button", { name: "Retry" }).click();
        await ready(page);
        assert.equal(navigations, before, `${hash}: Retry recovers without reloading the page`);
        await context.close();
      }
      console.log("lazy-chunks: chunk layout and browser Retry recovery checked.");
    } finally {
      await browser.close();
      await new Promise((resolve) => server.httpServer.close(resolve));
    }
  }
} finally {
  rmSync(outDir, { recursive: true, force: true });
}
