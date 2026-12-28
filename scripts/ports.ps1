<#
    Shared by start-all.ps1 and stop-all.ps1.
    Get-PortProgram returns nothing when the port is free. Otherwise it says which
    program holds it, whether that program runs from this project's folder, and
    which process to stop to close all of it.
#>
$root = Split-Path -Parent $PSScriptRoot

function Get-PortProgram($port) {
    $listener = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
    if (-not $listener) { return }

    $all = Get-CimInstance Win32_Process
    $holder = $all | Where-Object ProcessId -eq $listener.OwningProcess
    if (-not $holder) { return }

    # npm, nodemon and a command window sit above the program that holds the port.
    # Climb to the top of that chain: nodemon would otherwise start it again.
    $chain = @($holder)
    while ($true) {
        $child = $chain[-1]
        $parent = $all | Where-Object ProcessId -eq $child.ParentProcessId
        if (-not $parent -or $parent.CreationDate -gt $child.CreationDate -or
            $parent.Name -notin @('node.exe', 'python.exe', 'cmd.exe') -or
            $parent.CommandLine -notmatch 'nodemon|ts-node|npm|vite|uvicorn') { break }
        $chain += $parent
    }

    $paths = ($chain | ForEach-Object { "$($_.ExecutablePath) $($_.CommandLine)" }) -join ' '
    [pscustomobject]@{
        Name  = $holder.Name
        Id    = $holder.ProcessId
        TopId = $chain[-1].ProcessId
        Ours  = $paths.Replace('/', '\').IndexOf("$root\", [StringComparison]::OrdinalIgnoreCase) -ge 0
    }
}
