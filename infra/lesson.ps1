param(
    [string]$LanIP, [int]$Port=8080, [int]$DatabasePort=55432,
    [string]$DataRoot=(Join-Path $env:LOCALAPPDATA 'DroneLabClassroom'),
    [switch]$Stop, [switch]$Rebuild, [switch]$ShowLogin, [switch]$NoBrowser,
    [switch]$BackupBeforeUpgrade
)
$ErrorActionPreference='Stop'
$root=Split-Path $PSScriptRoot
Set-Location $root
$run=Join-Path $root '.lesson'
$data=Join-Path $DataRoot 'postgres'
$credentials=Join-Path $DataRoot 'teacher.txt'
$stateFile=Join-Path $DataRoot 'server.json'
function Secret {
    $bytes=New-Object byte[] 32
    $rng=[Security.Cryptography.RandomNumberGenerator]::Create()
    try {$rng.GetBytes($bytes)} finally {$rng.Dispose()}
    return [Convert]::ToBase64String($bytes)
}
function Checked([string]$what) { if($LASTEXITCODE -ne 0){throw "$what failed (exit $LASTEXITCODE)"} }
function Find-Tool([string]$name,[string[]]$paths) {
    if(Test-Path "$root\runtime"){
        $folder=if($name -eq 'java.exe'){'java'}else{'pgsql'}
        $bundled="$root\runtime\$folder\bin\$name"
        if(!(Test-Path $bundled)){throw "Bundled tool missing: $name. Run Install-DroneLab.exe again."}
        return $bundled
    }
    foreach($pattern in $paths){
        if(!$pattern){continue}
        $file=Get-Item -Path $pattern -ErrorAction SilentlyContinue | Sort-Object FullName -Descending | Select-Object -First 1
        if($file){return $file.FullName}
    }
    $cmd=Get-Command $name -ErrorAction SilentlyContinue
    if($cmd){return $cmd.Source}
    throw "Install $name and add it to PATH. See README.md."
}
function Show-Teacher {
    if(!(Test-Path $credentials)){throw 'Start the lesson first.'}
    if(Test-Path "$credentials.pending"){throw 'Restart the lesson to finish synchronizing the teacher login.'}
    Write-Host 'Private teacher login. Do not project this window.' -ForegroundColor Yellow
    Get-Content -LiteralPath $credentials -Encoding UTF8 | ForEach-Object {Write-Host $_}
}
if($ShowLogin){Show-Teacher;return}
$pg=Split-Path (Find-Tool 'pg_ctl.exe' @("$env:ProgramFiles\PostgreSQL\*\bin\pg_ctl.exe"))
# PostgreSQL initdb can pass the installation path through the Windows ANSI
# code page when loading extensions. Use its ASCII alias where available.
if(Test-Path "$root\runtime"){
    $pg=(New-Object -ComObject Scripting.FileSystemObject).GetFolder($pg).ShortPath
}
$live=$null
if(Test-Path $stateFile){
    $state=Get-Content $stateFile -Raw | ConvertFrom-Json
    $candidate=Get-Process -Id $state.process -ErrorAction SilentlyContinue
    if($candidate -and $candidate.ProcessName -eq 'java' -and $candidate.StartTime.ToUniversalTime().Ticks.ToString() -eq $state.started){$live=$candidate}
}
if($Stop){
    if($live){Stop-Process -InputObject $live -ErrorAction Stop; $live.WaitForExit()}
    if(Test-Path "$data\postmaster.pid"){
        & "$pg\pg_ctl.exe" -D $data -m fast -w stop
        Checked 'PostgreSQL stop'
    }
    Write-Host 'Lesson stopped. Data retained.'
    return
}
if(!$LanIP){
    $net=Get-NetIPConfiguration -ErrorAction SilentlyContinue | Where-Object {$_.IPv4DefaultGateway -and $_.NetAdapter.Status -eq 'Up'} |
        Sort-Object @{Expression={if($_.InterfaceAlias -match 'Wi-Fi|Wireless'){0}else{1}}},@{Expression={$_.NetIPv4Interface.InterfaceMetric}}
    $LanIP=($net | ForEach-Object {$_.IPv4Address.IPAddress} | Where-Object {$_ -notlike '169.254.*'} | Select-Object -First 1)
}
if(!$LanIP){$LanIP='127.0.0.1'}
if(([ipaddress]$LanIP).AddressFamily -ne 'InterNetwork'){throw 'Pass an IPv4 address with -LanIP.'}
if($Port -lt 1 -or $Port -gt 65535 -or $DatabasePort -lt 1 -or $DatabasePort -gt 65535){throw 'Invalid port.'}
$url="http://$($LanIP):$Port"
$local="http://127.0.0.1:$Port"
if($live -and ($Rebuild -or $state.url -ne $url)){
    Write-Host 'Restarting the classroom application for changed settings.'
    Stop-Process -InputObject $live
    $live.WaitForExit()
    $live=$null
}
if(!$live){
    if([Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners().Port -contains $Port){throw "Port $Port is occupied. Choose -Port 8088."}
    $java=Find-Tool 'java.exe' @("$env:ProgramFiles\Java\jdk-17*\bin\java.exe","$env:ProgramFiles\Eclipse Adoptium\jdk-17*\bin\java.exe","$env:ProgramFiles\JetBrains\PyCharm Community Edition 2022*\jbr\bin\java.exe","$env:JAVA_HOME\bin\java.exe")
    $env:JAVA_HOME=Split-Path (Split-Path $java)
    New-Item -ItemType Directory -Force -Path $run,$DataRoot | Out-Null
    if(!(Test-Path "$DataRoot\db.key")){
        if(Test-Path "$data\PG_VERSION"){throw 'The database already exists but its key is missing. Restore the original credentials.'}
        $sid=[Security.Principal.WindowsIdentity]::GetCurrent().User.Value
        & icacls.exe $DataRoot /inheritance:r /grant:r "*$($sid):(OI)(CI)F" '*S-1-5-18:(OI)(CI)F' | Out-Null
        Checked 'Private folder protection'
        Secret | Set-Content -Encoding ascii "$DataRoot\db.key"
    }
    if(!(Test-Path "$DataRoot\jwt.key")){Secret | Set-Content -Encoding ascii "$DataRoot\jwt.key"}
    if(!(Test-Path $credentials)){
        if(Test-Path "$data\PG_VERSION"){throw 'Restore teacher.txt from your private backup.'}
        @('teacher@example.test',(Secret).Substring(0,20)) | Set-Content -Encoding ascii $credentials
    }
    if($Rebuild -or !(Test-Path "$run\app.jar") -or !(Test-Path "$run\site\index.html")){
        $mvn=Find-Tool 'mvn.cmd' @("$env:ProgramFiles\JetBrains\IntelliJ IDEA *\plugins\maven-plugin\lib\maven3\bin\mvn.cmd")
        & $mvn -B -ntp -f backend/pom.xml package
        Checked 'Backend build'
        Push-Location web
        try{
            if(!(Test-Path 'node_modules\vite\bin\vite.js')){& npm.cmd ci; Checked 'npm ci'}
            & node.exe node_modules/typescript/bin/tsc --noEmit
            Checked 'TypeScript'
            & node.exe node_modules/vite/bin/vite.js build --outDir "$run\site"
            Checked 'Web build'
        }finally{Pop-Location}
        Copy-Item 'backend\target\dronelab-backend-0.1.0-SNAPSHOT.jar' "$run\app.jar" -Force
    }
    if(!(Test-Path "$data\PG_VERSION")){
        $share=Join-Path (Split-Path $pg) 'share'
        & "$pg\initdb.exe" -L $share -D $data --encoding=UTF8 --locale=C -U lesson --auth=scram-sha-256 "--pwfile=$DataRoot\db.key"
        Checked 'Database initialization'
    }
    & "$pg\pg_ctl.exe" -D $data status *> $null
    if($LASTEXITCODE -ne 0){
        & "$pg\pg_ctl.exe" -D $data -l "$DataRoot\postgres.log" -o "-h 127.0.0.1 -p $DatabasePort" -w start
        Checked 'Database startup'
    }
    $env:POSTGRES_USER='lesson'
    $env:POSTGRES_PASSWORD=Get-Content "$DataRoot\db.key"
    $env:PGPASSWORD=$env:POSTGRES_PASSWORD
    $argsPg=@('-h','127.0.0.1','-p',$DatabasePort,'-U','lesson','-d','postgres','-v','ON_ERROR_STOP=1')
    $found=& "$pg\psql.exe" @argsPg -Atc "select 1 from pg_database where datname='dronelab'"
    Checked 'Local database connection'
    if($found -ne '1'){
        & "$pg\createdb.exe" -h 127.0.0.1 -p $DatabasePort -U lesson dronelab
        Checked 'Create lesson database'
    }elseif($BackupBeforeUpgrade){
        & "$PSScriptRoot\backup.ps1" -DataRoot $DataRoot -DatabasePort $DatabasePort
    }
    $env:DB_URL="jdbc:postgresql://127.0.0.1:$DatabasePort/dronelab"
    $env:JWT_SECRET=Get-Content "$DataRoot\jwt.key"
    $env:DRONELAB_TEACHER_FILE=(Resolve-Path -LiteralPath $credentials).Path
    $env:SERVER_PORT="$Port"
    $env:SERVER_ADDRESS=if($LanIP -eq '127.0.0.1'){'127.0.0.1'}else{'0.0.0.0'}
    $env:SPRING_PROFILES_ACTIVE='prod'
    $env:LESSON_URL=$url
    $env:CORS_ALLOWED_ORIGINS="$url,$local,http://localhost:$Port"
    $env:SPRING_WEB_RESOURCES_STATIC_LOCATIONS=([uri]"$run\site\").AbsoluteUri
    $live=Start-Process -FilePath $java -ArgumentList '-jar','app.jar' -WorkingDirectory $run -WindowStyle Hidden -PassThru -RedirectStandardOutput "$DataRoot\server.log" -RedirectStandardError "$DataRoot\server.err"
    @{process=$live.Id;started=$live.StartTime.ToUniversalTime().Ticks.ToString();url=$url} | ConvertTo-Json | Set-Content -Encoding ascii $stateFile
    foreach($key in 'PGPASSWORD','POSTGRES_PASSWORD','DRONELAB_ADMIN_PASSWORD','DRONELAB_TEACHER_FILE','JWT_SECRET'){[Environment]::SetEnvironmentVariable($key,$null,'Process')}
}
$ready=$false
foreach($i in 1..90){
    if($live.HasExited){break}
    try{
        if((Invoke-RestMethod "$local/actuator/health" -TimeoutSec 2).status -eq 'UP' -and
           (Invoke-WebRequest "$local/admin" -UseBasicParsing -TimeoutSec 3).Content.Contains('id="root"') -and
           (Invoke-RestMethod "$local/api/v1/drones" -TimeoutSec 3).totalElements -gt 0){$ready=$true;break}
    }catch{}
    Start-Sleep 1
}
if(!$ready){throw "Startup check failed. Read $DataRoot\server.log and server.err"}
Write-Host "Teacher: $local/admin"
Write-Host "Project the QR page: $local/join"
if($LanIP -eq '127.0.0.1'){
    Write-Host 'Local mode. Connect to classroom Wi-Fi and start the lesson again for student access.'
}else{Write-Host "Students: $url/register"}
Write-Host "Private login file: $credentials"
Write-Host 'Use Stop-Lesson.cmd after class.'
if(!$NoBrowser){Start-Process "$local/admin"}


