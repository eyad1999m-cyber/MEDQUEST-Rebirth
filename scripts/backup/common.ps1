# Shared by backup.ps1 and restore.ps1.
function Set-PgTarget([string]$uri, [securestring]$password) {
    if ($uri -notmatch '^postgres(ql)?://([^:@]+)(:.*)?@([^:/@]+):(\d+)/([^?]+)') { throw "That does not look like a connection URI." }
    $env:PGUSER = $Matches[2]; $env:PGHOST = $Matches[4]; $env:PGPORT = $Matches[5]; $env:PGDATABASE = $Matches[6]
    $env:PGPASSWORD = (New-Object Net.NetworkCredential("", $password)).Password
    $env:PGCLIENTENCODING = "UTF8"
}

# Runs pg_dump or psql and stops on failure.
# No param block: PowerShell would read psql's own -t as a parameter name.
function Invoke-Pg {
    $tool = $args[0]; $rest = @($args | Select-Object -Skip 1)
    $found = Get-Command $tool -ErrorAction SilentlyContinue
    if (-not $found) {
        $found = Get-ChildItem "$env:ProgramFiles\PostgreSQL\*\bin\$tool.exe" -ErrorAction SilentlyContinue |
            Sort-Object { [int]$_.Directory.Parent.Name } | Select-Object -Last 1
    }
    if (-not $found) { throw "$tool not found. Install it once:  winget install PostgreSQL.PostgreSQL.17" }
    $path = if ($found.Source) { $found.Source } else { $found.FullName }
    & $path @rest
    if ($LASTEXITCODE -ne 0) { throw "$tool failed." }
}
