# Cloud sync (Supabase)

Student accounts and cloud backup of Focus Laboratory progress. The app stays local-first: localStorage remains what every screen reads and writes, and the cloud holds a synced copy. When Supabase is configured, every student must sign in before using MEDQUEST (owner decision, student card phase P2). With no Supabase variables (local development) MEDQUEST opens without an account as before.

Owner-approved plan: https://claude.ai/artifact/KCNWCzreHSM2qRW2gtJtNx

## Phases

| Phase | Scope | State |
| --- | --- | --- |
| C0 | Schema, RLS, rollback, RLS tests, env template. No app code. | Done |
| C1 | Supabase client wiring, off without env variables | Done |
| C2 | Student sign-up, sign-in, sign-out, password reset on the Profile route | Done |
| C3 | One-way import of local samples and positions, with backup | Not started |
| C4 | Two-way sync, offline queue, conflict rules | Not started |
| C5 | Shared computers, restore from backup, launch checklist | Not started |

Each phase needs separate owner approval.

## Data

| Table | Mirrors | Notes |
| --- | --- | --- |
| `profiles` | `medquest.avatar.v1` (card `avatar`) | Created by trigger for each new account. 0002 adds `student_no` (sign-up order, shown as 00001), `full_name`, `gender` (male/female), `academic_year` (1–7), `university`, `specialization`, `avatar` (JSON). Students can update only those card fields and `display_name` |
| `focus_samples` | `medquest.focus.sample.v1.<id>` | Key (`user_id`, `id`); `completed_at` and `minutes` cannot change after insert |
| `cabinet_positions` | `medquest.focus.position.v1.<id>` | Key (`user_id`, `sample_id`); no unique slot constraint by design |
| `cloud_imports` | — | Audit of each local-to-cloud import |

RLS: signed-in students select, insert and update only their own rows. There are no delete policies. Signed-out (`anon`) access is revoked.

## Project

Supabase project `medquest-rebirth` (ref `ayezrrsvtqskmgxswanh`, eu-central-1), separate from the legacy `medquest` project so accounts are not shared. Migration 0001 applied 2026-12-12; RLS checks passed there and Security Advisor reported no issues.

Before students sign up, in Authentication > URL Configuration set Site URL to the deployed address and add it (and `http://localhost:5173`) to Redirect URLs, and configure custom SMTP: the built-in mailer sends 2 emails per hour.

## Accounts (C1, C2)

`src/cloud/client.ts` creates the client only when both `VITE_` variables are set (PKCE flow, so email links return to `#profile`). `src/cloud/Account.tsx` is lazy-loaded on the Profile route: sign in, create account (email, password of 8+ characters, confirmation), forgot password and set a new password from the email link, signed-in view with sign out. Without the variables Profile says accounts are not configured. No progress is synced yet.

P2 (required sign-in): `AuthGate` in `src/cloud/Account.tsx` wraps the whole app when both variables are set (`src/main.tsx` loads it before rendering). Signed out, or after a password-reset link, the student sees only the sign-in / create account / reset form; signed in, the app opens and Profile shows the account with Sign out. If the server sign-out fails (offline), the session is still ended on this device.

P3 (first card): after sign-in, `src/cloud/CardSetup.tsx` reads the student's `profiles` row. While `full_name` is empty it shows Create your student card (full name, male/female, academic year 1–7, optional university and specialization), saves them to the row and opens Profile. Needs migration 0002 on the project; if the row cannot load the student sees Retry instead of the app.

P4 (card): CardSetup shares the loaded row through `CardContext` (`src/cloud/card.ts`, no supabase-js import). Profile shows `src/avatar/StudentCard.tsx` (owner's Standard design: name, player ID `MQ-000001` with a Code 39 barcode, academic year, specialization, university, member since; rank and level wait for the level system). Clicking the portrait opens the doctor editor; Back returns to the card. Doctor changes save to this browser and to `profiles.avatar`; on load the account's saved doctor wins. Female students see the male art until female art exists. `pnpm build` runs `scripts/check-secrets.mjs`, which fails if an `sb_secret_` key or a `service_role` JWT is in `dist/`.

## Applying the schema

1. Create a free Supabase project. Keep a second one for tests.
2. Run the files in `supabase/migrations/` in order in the SQL editor (or `supabase db push`). 0002 (student card) applied to `medquest-rebirth` 2026-12-13 with owner approval; Security Advisor clean. Email confirmation is off there until custom SMTP works.
3. Check Advisors > Security shows no RLS warnings.

Rollback runs in reverse order. `supabase/rollback/0002_student_card.sql` drops the card fields and student numbers. `supabase/rollback/0001_init.sql` drops the tables and triggers and deletes all cloud data. Take a dump first (`pg_dump` or `supabase db dump --data-only`). Students' local data is untouched.

The free plan has no automatic backups and pauses after a week without activity. Dump the database weekly and before every schema change.

## Tests

`tests/cloud-rls.mjs` runs `supabase/tests/rls.sql` when `SUPABASE_TEST_DB_URL` is set, and is skipped otherwise. The SQL runs in one transaction and rolls back. Point it at the test project, never production.

To run it on a plain local Postgres, apply `supabase/tests/local-auth-stub.sql` (a stand-in for Supabase's `auth` schema and roles), then the migrations, then the test.

## Keys

Only `VITE_SUPABASE_URL` and the publishable key (`sb_publishable_…`) go in `.env.local`, which is git-ignored; see `.env.example`. The secret key (`sb_secret_…`, formerly `service_role`) is never used by the app and must never appear in the repository or a `VITE_` variable.
