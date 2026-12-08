param([Parameter(Mandatory)][string]$InstallRoot,[switch]$TestMode,[int]$Port=8080,[int]$DatabasePort=55432)
$ErrorActionPreference='Stop'
$app=Split-Path $PSScriptRoot
$data=Join-Path $env:LOCALAPPDATA 'DroneLabClassroom'
$desktop=[Environment]::GetFolderPath('DesktopDirectory')
$menu=Join-Path ([Environment]::GetFolderPath('Programs')) 'DRONE LAB'
if($TestMode){
    $data=Join-Path $InstallRoot 'data'
    $desktop=$menu=Join-Path $InstallRoot 'shortcuts'
}
$log=Join-Path $InstallRoot 'install.log'
try {
    $version=Join-Path $data 'postgres\PG_VERSION'
    if((Test-Path $version) -and (Get-Content $version) -ne '18'){
        throw 'Existing database uses another PostgreSQL version. Back up and migrate it before installing.'
    }
    $params=@{DataRoot=$data;Port=$Port;DatabasePort=$DatabasePort;NoBrowser=$true}
    if($TestMode){$params.LanIP='127.0.0.1'}
    $lesson=Join-Path $PSScriptRoot 'lesson.ps1'
    $current=Join-Path $InstallRoot 'current.txt'
    if(Test-Path "$data\postgres\postmaster.pid"){
        if(!(Test-Path $current)){
            throw 'Сначала остановите предыдущий учебный сервер через Stop-Lesson.cmd и повторите установку.'
        }
        & $lesson @params -Stop
    }
    & $lesson @params -BackupBeforeUpgrade
    New-Item -ItemType Directory -Force -Path $menu,$desktop|Out-Null
    $shell=New-Object -ComObject WScript.Shell
    function Shortcut($folder,$name,$file){
        # WScript can lose Cyrillic filenames on English Windows. Save under
        # an ASCII name and let Unicode file APIs assign the display name.
        $tmp=Join-Path $app ($file+'.lnk')
        $link=$shell.CreateShortcut($tmp)
        $link.TargetPath=Join-Path $app $file
        $link.WorkingDirectory=$app
        $link.Save()
        [IO.File]::Copy($tmp,(Join-Path $folder ("DRONE LAB"+$name+'.lnk')),$true)
    }
    foreach($folder in @($desktop,$menu)|Select-Object -Unique){
        Shortcut $folder '' 'Start-Lesson.cmd'
        Shortcut $folder ' - Вход преподавателя' 'Teacher-Login.cmd'
        Shortcut $folder ' - Доступ по Wi-Fi' 'Class-WiFi.cmd'
    }
    Shortcut $menu ' - Остановить' 'Stop-Lesson.cmd'
    Shortcut $menu ' - Резервная копия' 'Backup-Lesson.cmd'
    Shortcut $menu ' - Проверить подключение' 'Check-Lesson.cmd'
    $app|Set-Content $current -Encoding UTF8
    'Installation completed.'|Set-Content $log -Encoding UTF8
    if(!$TestMode){Start-Process "http://127.0.0.1:$Port/admin"}
}catch{
    @($_.Exception.Message,$_.ScriptStackTrace,($_ | Out-String))|Set-Content $log -Encoding UTF8
    Write-Error $_
    exit 1
}
