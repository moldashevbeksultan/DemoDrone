param([Parameter(Mandatory)][string]$Installer,[int]$Port=38097,[int]$DatabasePort=35497,[switch]$AsciiPath)
$ErrorActionPreference='Stop'
$exe=(Resolve-Path $Installer).Path
$suffix=if($AsciiPath){"test"}else{[char]0x41C}
$root=Join-Path $env:TEMP ('Drone Lab '+$suffix+' '+[guid]::NewGuid().ToString('N').Substring(0,8))
$base="http://127.0.0.1:$Port"
function Install {
    $log=$root+[guid]::NewGuid().ToString();$proc=Start-Process $exe -ArgumentList @('--test',('"' + $root + '"'),$Port,$DatabasePort) -WindowStyle Hidden -PassThru -RedirectStandardOutput "$log.out" -RedirectStandardError "$log.err"
    $handle=$proc.Handle
    if(!$proc.WaitForExit(300000)){throw 'Installer timeout'}
    if($proc.ExitCode -or !(Test-Path "$root\current.txt")){
        if(Test-Path "$root\install.log"){Get-Content "$root\install.log" -First 8 | Write-Host}
        foreach($file in "$log.err","$root\install.log","$root\data\postgres.log","$root\data\server.err","$root\data\server.log"){
            if(Test-Path $file){
                Get-Content $file -Tail 80 | Where-Object {$_ -match 'error|failed|exception|fatal|denied|cannot|invalid|missing|not found' -and $_ -notmatch 'password|secret|token'} | Write-Host
            }
        }
        throw "Installer failed. See $root\install.log"
    }
}
function Login {
    $lines=Get-Content "$root\data\teacher.txt" -Encoding UTF8
    $body=@{email=[string]$lines[0];password=[string]$lines[1];platform='WEB'}|ConvertTo-Json
    $auth=Invoke-RestMethod "$base/api/v1/auth/login" -Method Post -ContentType application/json -Body $body
    if($auth.user.role -ne 'ADMIN'){throw 'Teacher login failed'}
}
function Stop-Test {
    if(Test-Path "$root\current.txt"){
        $app=Get-Content "$root\current.txt" -Encoding UTF8
        & "$app\infra\lesson.ps1" -Stop -DataRoot "$root\data"
    }
}
try {
    Install
    $app=Get-Content "$root\current.txt" -Encoding UTF8
    if(!(Test-Path "$root\shortcuts\DRONE LAB.lnk")){throw 'No desktop shortcut'}
    $state=Get-Content "$root\data\server.json" -Raw|ConvertFrom-Json
    $fs=New-Object -ComObject Scripting.FileSystemObject
    if($fs.GetFile((Get-Process -Id $state.process).Path).ShortPath -ne $fs.GetFile("$app\runtime\java\bin\java.exe").ShortPath){throw 'Wrong Java'}
    if((Invoke-RestMethod "$base/api/v1/drones?size=100").totalElements -ne 24){throw 'Catalog'}
    Login
    $hash=(Get-FileHash "$root\data\teacher.txt").Hash
    $name=[guid]::NewGuid().ToString('N')+'@example.org'
    $body=@{email=$name;password=[guid]::NewGuid().ToString();fullName='Test Student';platform='WEB'}|ConvertTo-Json
    $null=Invoke-RestMethod "$base/api/v1/auth/register" -Method Post -ContentType application/json -Body $body
    & "$app\infra\backup.ps1" -DataRoot "$root\data" -DatabasePort $DatabasePort
    Stop-Test
    Install
    Login
    if((Get-FileHash "$root\data\teacher.txt").Hash -ne $hash){throw 'Password replaced'}
    $null=Invoke-RestMethod "$base/api/v1/auth/login" -Method Post -ContentType application/json -Body $body
    if(@(Get-ChildItem "$root\data\*.dump").Count -lt 2){throw 'Missing backup'}
    Write-Host 'PASS offline install, shortcuts, bundled Java, PostgreSQL, catalog, teacher, backup, reinstall and student persistence'
} finally {Stop-Test}
