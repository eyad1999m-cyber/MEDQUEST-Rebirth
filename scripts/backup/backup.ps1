# Weekly read-only backup of the MEDQUEST Supabase database to this PC. See README.md.
#   backup.ps1            make a backup now (asks for the connection once)
#   backup.ps1 -Schedule  also run it every week
# The files hold student emails and password hashes: keep them out of Git and public places.
param([switch]$Schedule, [string]$Out = (Join-Path $HOME "MEDQUEST-backups"))
$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "common.ps1")
New-Item -ItemType Directory -Force $Out | Out-Null

$saved = Join-Path $Out "connection.xml"
if (-not (Test-Path $saved)) {
    Write-Host "Supabase dashboard > Connect > Session pooler: copy the URI (leave [YOUR-PASSWORD] as it is)."
    $uri = Read-Host "Connection URI"
    Set-PgTarget $uri (Read-Host "Database password" -AsSecureString)
    Invoke-Pg psql -X -q -c "select 1" | Out-Null   # fail now, before saving a wrong password
    # Windows encrypts the password so only this user on this PC can read it.
    @{ uri = $uri; password = (ConvertTo-SecureString $env:PGPASSWORD -AsPlainText -Force) } | Export-Clixml $saved
}
$c = Import-Clixml $saved
Set-PgTarget $c.uri $c.password

$stamp = Get-Date -Format "yyyy-MM-dd_HHmm"
$tmp = Join-Path $Out "unfinished-$stamp"
New-Item -ItemType Directory -Force $tmp | Out-Null
Invoke-Pg pg_dump --data-only --no-owner --table=auth.users --table=auth.identities "--file=$(Join-Path $tmp 'auth.sql')"
Invoke-Pg pg_dump --no-owner --schema=public "--file=$(Join-Path $tmp 'public.sql')"
Rename-Item $tmp $stamp   # a folder named by date is always complete
Write-Host "Backup saved: $(Join-Path $Out $stamp)"

if ($Schedule) {
    $action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`" -Out `"$Out`""
    $trigger = New-ScheduledTaskTrigger -Weekly -DaysOfWeek Friday -At 8pm
    $settings = New-ScheduledTaskSettingsSet -StartWhenAvailable   # PC was off: run when it is back
    Register-ScheduledTask -TaskName "MEDQUEST backup" -Action $action -Trigger $trigger -Settings $settings -Force | Out-Null
    Write-Host "Scheduled: every Friday 20:00."
}
