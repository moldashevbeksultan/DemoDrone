# Uses a synthetic private file. Never reads the running lesson's credentials.
$ErrorActionPreference='Stop'
$launcher=Join-Path (Split-Path $PSScriptRoot) 'infra/lesson.ps1'
$folder=Join-Path ([IO.Path]::GetTempPath()) ('lesson-login-'+[guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $folder | Out-Null
$file=Join-Path $folder 'teacher.txt'
# Keep this source ASCII for Windows PowerShell 5.1. Construct a Cyrillic prefix.
$password=([string][char]0x0416)+[char]0x0451+[guid]::NewGuid().ToString('N')
[IO.File]::WriteAllLines($file,[string[]]@('test@example.org',$password),[Text.UTF8Encoding]::new($false))
$lines=@(& $launcher -ShowLogin -DataRoot $folder 6>&1 | ForEach-Object { $_.ToString() })
if ($lines[-1] -cne $password) {throw 'UTF-8 private login display failed'}
[IO.File]::WriteAllText("$file.pending",'test')
$blocked=$false
try { & $launcher -ShowLogin -DataRoot $folder 6>&1 | Out-Null }
catch { $blocked=$_.Exception.Message -like 'Restart the lesson*' }
if (!$blocked) {throw 'Pending credential update was not detected'}
Write-Output 'PASS private UTF-8 display and pending update warning'
