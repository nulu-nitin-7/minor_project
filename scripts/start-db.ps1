# Start the project's own PostgreSQL (port 5433) without a console window, so
# closing a window cannot stop the database. Set it up with SETUP-DATABASE.bat.
$pg = Join-Path (Split-Path -Parent $PSScriptRoot) '.local-postgres'
$options = '-D "{0}\data" -l "{0}\postgres.log" -o "-p 5433" start' -f $pg
Start-Process -FilePath (Join-Path $pg 'pgsql\bin\pg_ctl.exe') -ArgumentList $options -WindowStyle Hidden
