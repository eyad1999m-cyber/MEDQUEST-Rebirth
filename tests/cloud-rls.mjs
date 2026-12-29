// Runs supabase/tests/rls.sql against SUPABASE_TEST_DB_URL (a test project or local Postgres
// with the migration applied). Skipped when the variable is unset.
import { execFileSync } from "node:child_process";
const url = process.env.SUPABASE_TEST_DB_URL;
if (!url) console.log("cloud-rls: skipped (SUPABASE_TEST_DB_URL not set)");
else {
  const out = execFileSync("psql", [url, "-v", "ON_ERROR_STOP=1", "-q", "-t", "-f", "supabase/tests/rls.sql"], { encoding: "utf8" });
  if (!out.includes("rls checks passed")) throw new Error(out);
  console.log("cloud-rls: passed");
}
