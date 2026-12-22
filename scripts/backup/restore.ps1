# Loads one backup folder into a NEW, EMPTY Supabase (self-hosted or a new project). See README.md.
#   restore.ps1 C:\Users\you\MEDQUEST-backups\2026-12-25_2000
param([Parameter(Mandatory)][string]$Backup)
$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "common.ps1")
Set-PgTarget (Read-Host "Connection URI of the NEW database") (Read-Host "Its password" -AsSecureString)

$has = Invoke-Pg psql -X -A -t -c "select count(*) from pg_tables where schemaname = 'public'"
if ([int]"$has" -ne 0) { throw "This database already has tables. Restore only into a new, empty one." }

$schema = Join-Path ([IO.Path]::GetTempPath()) "medquest-public.sql"
# These lines fail on a fresh Supabase: the schema exists and supabase_admin belongs to the platform.
Get-Content (Join-Path $Backup "public.sql") -Encoding UTF8 |
    Where-Object { $_ -notmatch '^(CREATE SCHEMA public;|COMMENT ON SCHEMA public |ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin )' } |
    ForEach-Object -Begin { $w = New-Object IO.StreamWriter $schema } -Process { $w.WriteLine($_) } -End { $w.Close() }

Invoke-Pg psql -X -q --single-transaction -v ON_ERROR_STOP=1 "--file=$(Join-Path $PSScriptRoot 'before.sql')" "--file=$(Join-Path $Backup 'auth.sql')" "--file=$schema" "--file=$(Join-Path $PSScriptRoot 'after.sql')" | Out-Null
Remove-Item $schema
Invoke-Pg psql -X -c "select (select count(*) from auth.users) as students, (select count(*) from public.profiles) as profiles"
