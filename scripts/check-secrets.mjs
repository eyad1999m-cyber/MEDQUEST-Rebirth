// Fails the build if a Supabase secret key reaches the browser bundle.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
const files = readdirSync("dist", { recursive: true }).map(String).filter((f) => /\.(js|html|css|map)$/.test(f));
// Legacy keys are JWTs; only one whose payload says service_role is secret.
const serviceJwt = (text) =>
  (text.match(/eyJ[\w-]+\.eyJ[\w-]+\.[\w-]+/g) ?? []).some((jwt) => {
    try { return JSON.parse(Buffer.from(jwt.split(".")[1], "base64url")).role === "service_role"; } catch { return false; }
  });
const leaks = files.filter((f) => {
  const text = readFileSync(join("dist", f), "utf8");
  return /sb_secret_[A-Za-z0-9_-]{8,}/.test(text) || serviceJwt(text);
});
if (leaks.length) throw new Error("Supabase secret key found in: " + leaks.join(", "));
console.log(`check-secrets: ${files.length} files clean`);
