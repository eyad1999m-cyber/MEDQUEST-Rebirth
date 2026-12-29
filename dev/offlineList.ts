// Writes dist/offline.json: every file of this build with its hash and size.
// src/offline.ts downloads from it when a student turns on "Use without internet".
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { Plugin } from "vite";

// .woff is only for browsers too old for a service worker; _headers is read by Cloudflare and never served.
const skip = /(^|\/)(_headers|sw\.js|offline\.json)$|\.woff$/;

export function offlineList(): Plugin {
  let dir = "";
  return {
    name: "medquest-offline-list",
    apply: "build",
    configResolved(config) { dir = resolve(config.root, config.build.outDir); },
    closeBundle() {
      const files: Record<string, [hash: string, size: number]> = {};
      for (const name of readdirSync(dir, { recursive: true }) as string[]) {
        const path = name.replaceAll("\\", "/"), full = join(dir, name);
        if (skip.test(path) || !statSync(full).isFile()) continue;
        const bytes = readFileSync(full);
        files[path] = [createHash("sha256").update(bytes).digest("hex"), bytes.length];
      }
      writeFileSync(join(dir, "offline.json"), JSON.stringify(files));
    },
  };
}
