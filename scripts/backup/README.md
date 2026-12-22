# Database backup and restore

`backup.ps1` reads the live database and writes `%USERPROFILE%\MEDQUEST-backups\<date>\`
(`auth.sql`: accounts, `public.sql`: everything the site stores). It changes nothing on Supabase.

The files hold student emails and password hashes. Never commit or upload them publicly.
Copy a backup to a USB stick or private drive now and then: a dead PC loses the only copy.

## Setup (once, Windows)

1. `winget install PostgreSQL.PostgreSQL.17`
2. `powershell -ExecutionPolicy Bypass -File backup.ps1 -Schedule`
3. Paste the **Session pooler** URI (Supabase dashboard > Connect) and the database password.
   The password is stored encrypted for your Windows user only. To change it, delete `connection.xml`.

## Moving without paying

1. Create an empty Supabase: self-hosted (Docker, https://supabase.com/docs/guides/self-hosting/docker)
   on your own server, or a new free project (same free limits).
2. `powershell -ExecutionPolicy Bypass -File restore.ps1 <backup folder>`
3. Point the site at it: URL and publishable key in `wrangler.jsonc` and the Cloudflare build variables,
   the host in `public/_headers`.
4. Set up again by hand (not in the database): Google sign-in (client ID and redirect URL), email (SMTP and
   templates), Site URL, CAPTCHA.

Students keep their accounts and passwords, and sign in once more. Books and other device data are not in
Supabase. A backup is a snapshot: anything after it is lost.

## Test

`bash test.sh` (Linux with PostgreSQL 16+ and PowerShell) builds a fake Supabase, runs both scripts and
compares schema, rights and rows.
