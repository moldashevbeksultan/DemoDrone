param([int]$DatabasePort=55432,[string]$DataRoot=(Join-Path $env:LOCALAPPDATA 'DroneLabClassroom'))
$ErrorActionPreference='Stop'
$pg=Get-Item "$env:ProgramFiles\PostgreSQL\*\bin\pg_dump.exe" -ErrorAction SilentlyContinue | Sort-Object FullName -Descending | Select-Object -First 1
$bundled=Join-Path (Split-Path $PSScriptRoot) 'runtime\pgsql\bin\pg_dump.exe'
if(Test-Path $bundled){$pg=Get-Item $bundled}
if(!$pg){$pg=Get-Item (Get-Command pg_dump.exe).Source}
$env:PGPASSWORD=Get-Content "$DataRoot\db.key"
$file=Join-Path $DataRoot ('lesson-'+(Get-Date -Format 'yyyyMMdd-HHmmss-fff')+'.dump')
& $pg.FullName -h 127.0.0.1 -p $DatabasePort -U lesson -d dronelab -Fc -f $file
if($LASTEXITCODE){throw 'Backup failed. Start the lesson before making a backup.'}
& (Join-Path $pg.DirectoryName 'pg_restore.exe') --list $file | Out-Null
if($LASTEXITCODE){throw 'Cannot read backup archive.'}
Write-Host "Backup saved: $file"
