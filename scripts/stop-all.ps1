<#
    Closes what START-ALL.bat opens: the website, the server, the AI service and the
    project's own database. Only programs that run from this folder are closed.
    Nothing is lost: accounts and reports are there again at the next start.

    -KeepDatabase leaves the database running. The setup uses this to restart the rest.
#>
param([switch]$KeepDatabase)
. (Join-Path $PSScriptRoot 'ports.ps1')

$failed = $false
foreach ($service in @(@('Website', 5173), @('Server', 3001), @('AI service', 8001))) {
    $name, $port = $service
    $program = Get-PortProgram $port
    if (-not $program) { "  $name was not running"; continue }
    if (-not $program.Ours) {
        "  Port $port is used by another program ($($program.Name), process $($program.Id)). It was left alone."
        continue
    }
    & taskkill /PID $program.TopId /T /F | Out-Null
    for ($i = 0; $i -lt 20 -and (Get-PortProgram $port); $i++) { Start-Sleep -Milliseconds 250 }
    if (Get-PortProgram $port) { "  $name could not be closed"; $failed = $true } else { "  $name closed" }
}

if (-not $KeepDatabase) {
    $pg = Join-Path $root '.local-postgres'
    $control = "$pg\pgsql\bin\pg_ctl.exe"
    if (Test-Path $control) { & $control -D "$pg\data" status | Out-Null }
    if (-not (Test-Path $control) -or $LASTEXITCODE -ne 0) {
        '  Database was not running'
    } else {
        & $control -D "$pg\data" -m fast -w -t 60 stop | Out-Null
        if ($LASTEXITCODE -eq 0) { '  Database closed' } else { '  Database could not be closed'; $failed = $true }
    }

    # The START-ALL window may still be open, waiting for a key.
    Get-CimInstance Win32_Process -Filter "Name='cmd.exe'" |
        Where-Object { "$($_.CommandLine)".IndexOf("$root\START-ALL.bat", [StringComparison]::OrdinalIgnoreCase) -ge 0 } |
        ForEach-Object { & taskkill /PID $_.ProcessId /T /F | Out-Null }
}
exit [int]$failed
