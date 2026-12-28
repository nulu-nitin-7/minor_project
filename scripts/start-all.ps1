<#
    Starts Health Buddy: the project's own database, the AI service, the server and
    the website. Waits until each one answers, then opens the browser. Whatever is
    already running is left as it is. STOP-ALL.bat closes it all again.
#>
. (Join-Path $PSScriptRoot 'ports.ps1')

$pg = Join-Path $root '.local-postgres\pgsql\bin'
$python = "$root\ai-service\.venv\Scripts\python.exe"
$needed = @("$pg\pg_ctl.exe", "$root\backend\node_modules", "$root\frontend\node_modules", $python)
if ($needed | Where-Object { -not (Test-Path $_) }) {
    'The project is not set up yet. Double-click RUN-SETUP.bat first.'
    exit 1
}

# A Python environment remembers the folder it was made in. If this folder was moved or
# renamed, point it at the new place. The packages in it stay as they are.
function Test-Python {
    & cmd /c "`"$python`" -c pass >nul 2>&1"
    return $LASTEXITCODE -eq 0
}
if (-not (Test-Python)) {
    $private = "$root\ai-service\.python312\python.exe"
    if (Test-Path $private) { & $private -m venv --without-pip "$root\ai-service\.venv" | Out-Null }
    if (-not (Test-Python)) {
        'Python does not work in this folder yet. Double-click RUN-SETUP.bat to repair it.'
        exit 1
    }
}

$services = @(
    @{ Name = 'AI service'; Port = 8001; Folder = 'ai-service'; Log = 'ai-service.log'
       Command = '.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8001'
       Url = 'http://127.0.0.1:8001/health' }
    # The server only says it is healthy once it can reach the database and the AI service.
    @{ Name = 'Server'; Port = 3001; Folder = 'backend'; Log = 'backend.log'
       Command = 'npm run dev'; Url = 'http://127.0.0.1:3001/api/health' }
    @{ Name = 'Website'; Port = 5173; Folder = 'frontend'; Log = 'frontend.log'
       Command = 'npm run dev'; Url = 'http://127.0.0.1:5173/' }
)

# Another program on one of these ports would answer in Health Buddy's place.
$running = @{}
foreach ($service in $services) {
    $program = Get-PortProgram $service.Port
    if ($program -and -not $program.Ours) {
        "Port $($service.Port) is used by another program: $($program.Name), process $($program.Id)."
        'Close that program, then double-click START-ALL.bat again.'
        exit 1
    }
    $running[$service.Name] = [bool]$program
}

'Starting Health Buddy...'

function Test-Database {
    & "$pg\pg_isready.exe" -h 127.0.0.1 -p 5433 | Out-Null
    return $LASTEXITCODE -eq 0
}
if (-not (Test-Database)) {
    & (Join-Path $PSScriptRoot 'start-db.ps1')
    $deadline = (Get-Date).AddSeconds(60)
    while (-not (Test-Database)) {
        if ((Get-Date) -gt $deadline) {
            '  The database did not start. Its messages are in .local-postgres\postgres.log'
            exit 1
        }
        Start-Sleep -Milliseconds 500
    }
}
'  Database is ready'

foreach ($service in $services) {
    if ($running[$service.Name]) { continue }
    $line = "/c title Health Buddy - $($service.Name) & cd /d `"$root\$($service.Folder)`" && " +
            "$($service.Command) > `"$PSScriptRoot\$($service.Log)`" 2>&1"
    $service.Window = Start-Process cmd.exe -ArgumentList $line -WindowStyle Minimized -PassThru
}

function Test-Answer($url) {
    try { return (Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 6).StatusCode -eq 200 } catch { return $false }
}
$deadline = (Get-Date).AddSeconds(180)
$waiting = $services
while ($waiting) {
    $left = @()
    foreach ($service in $waiting) {
        if (Test-Answer $service.Url) { "  $($service.Name) is ready"; continue }
        $left += $service
    }
    $closed = $left | Where-Object { $_.Window -and $_.Window.HasExited }
    if ($left -and ($closed -or (Get-Date) -gt $deadline)) {
        foreach ($service in $left) {
            ''
            "$($service.Name) did not start. The last lines of scripts\$($service.Log):"
            Get-Content (Join-Path $PSScriptRoot $service.Log) -Tail 12 -ErrorAction SilentlyContinue | ForEach-Object { "    $_" }
        }
        ''
        'Double-click STOP-ALL.bat, then START-ALL.bat once more.'
        exit 1
    }
    $waiting = $left
    if ($waiting) { Start-Sleep -Milliseconds 500 }
}

''
'Health Buddy is open at http://localhost:5173'
'Leave the three small windows in the taskbar open while you use it.'
'To close everything, double-click STOP-ALL.bat.'
Start-Process 'http://localhost:5173'
