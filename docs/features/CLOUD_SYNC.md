# Cloud sync (Supabase)

Student accounts and cloud backup of Focus Laboratory progress. The app stays local-first: localStorage remains what every screen reads and writes, and the cloud holds a synced copy. Without an account, offline, or with no Supabase variables, MEDQUEST behaves exactly as before.

Owner-approved plan: https://claude.ai/artifact/KCNWCzreHSM2qRW2gtJtNx

## Phases

| Phase | Scope | State |
| --- | --- | --- |
| C0 | Schema, RLS, rollback, RLS tests, env template. No app code. | Done |
| C1 | Supabase client wiring, off without env variables | Not started |
| C2 | Student sign-up, sign-in, sign-out, password reset on the Profile route | Not started |
| C3 | One-way import of local samples and positions, with backup | Not started |
| C4 | Two-way sync, offline queue, conflict rules | Not started |
| C5 | Shared computers, restore from backup, launch checklist | Not started |

Each phase needs separate owner approval.

## Data

| Table | Mirrors | Notes |
| --- | --- | --- |
| `profiles` | — | Created by trigger for each new account |
| `focus_samples` | `medquest.focus.sample.v1.<id>` | Key (`user_id`, `id`); `completed_at` and `minutes` cannot change after insert |
| `cabinet_positions` | `medquest.focus.position.v1.<id>` | Key (`user_id`, `sample_id`); no unique slot constraint by design |
| `cloud_imports` | — | Audit of each local-to-cloud import |

RLS: signed-in students select, insert and update only their own rows. There are no delete policies. Signed-out (`anon`) access is revoked.

## Applying the schema

1. Create a free Supabase project. Keep a second one for tests.
2. Run `supabase/migrations/0001_init.sql` in the SQL editor (or `supabase db push`).
3. Check Advisors > Security shows no RLS warnings.

Rollback: `supabase/rollback/0001_init.sql` drops the tables and triggers and deletes all cloud data. Take a dump first (`pg_dump` or `supabase db dump --data-only`). Students' local data is untouched.

The free plan has no automatic backups and pauses after a week without activity. Dump the database weekly and before every schema change.

## Tests

`tests/cloud-rls.mjs` runs `supabase/tests/rls.sql` when `SUPABASE_TEST_DB_URL` is set, and is skipped otherwise. The SQL runs in one transaction and rolls back. Point it at the test project, never production.

To run it on a plain local Postgres, apply `supabase/tests/local-auth-stub.sql` (a stand-in for Supabase's `auth` schema and roles), then the migration, then the test.

## Keys

Only `VITE_SUPABASE_URL` and the publishable key (`sb_publishable_…`) go in `.env.local`, which is git-ignored; see `.env.example`. The secret key (`sb_secret_…`, formerly `service_role`) is never used by the app and must never appear in the repository or a `VITE_` variable.
