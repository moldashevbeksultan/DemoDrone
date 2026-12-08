param([Parameter(Mandatory)][string]$Output,[string]$Maven='mvn.cmd',[switch]$UseBuiltJar)
$ErrorActionPreference='Stop'
$root=Split-Path $PSScriptRoot
Set-Location $root
New-Item -ItemType Directory -Force $Output|Out-Null
$Output=(Resolve-Path $Output).Path
$stage=Join-Path $Output ([guid]::NewGuid().ToString('N').Substring(0,8))
New-Item -ItemType Directory $stage|Out-Null
function Check($name){if($LASTEXITCODE){throw "$name failed ($LASTEXITCODE)"}}
function Download($file,$url,$hash){
    $dest=Join-Path $Output $file
    if(!(Test-Path $dest)){& curl.exe -fLsS --retry 3 $url -o "$dest.part";Check $file;Move-Item "$dest.part" $dest}
    if((Get-FileHash $dest).Hash -ne $hash){throw "Unexpected SHA-256 for $file"}
}
Download java.zip 'https://github.com/adoptium/temurin17-binaries/releases/download/jdk-17.0.21.1%2B2/OpenJDK17U-jre_x64_windows_hotspot_17.0.21.1_2.zip' '739d8f2fd286dc2736d55cc8c9260980baefd275ad48cda242335bb0f08e0795'
Download pg.zip 'https://get.enterprisedb.com/postgresql/postgresql-18.7-3-windows-x64-binaries.zip' '94467cc84fef454fd38706fe22596065bf3deab6e45e3514e8aeae5111db6523'
Download vc.exe 'https://download.visualstudio.microsoft.com/download/pr/e9604e21-4b79-4096-a4b3-1b63d4b55b4d/CC0FF0EB1DC3F5188AE6300FAEF32BF5BEEBA4BDD6E8E445A9184072096B713B/VC_redist.x64.exe' 'cc0ff0eb1dc3f5188ae6300faef32bf5beeba4bdd6e8e445a9184072096b713b'
if(!$UseBuiltJar){& $Maven -B -ntp -f backend/pom.xml clean package;Check 'Maven'}
Push-Location web
try{
    if(!(Test-Path node_modules/vite/bin/vite.js)){& npm.cmd ci;Check 'npm'}
    & node.exe node_modules/typescript/bin/tsc --noEmit;Check 'TypeScript'
    & node.exe node_modules/vite/bin/vite.js build --outDir "$stage/site";Check 'Vite'
}finally{Pop-Location}
Add-Type -AssemblyName System.IO.Compression.FileSystem
Add-Type -AssemblyName System.IO.Compression
$payload="$stage\payload.zip"
$zip=[IO.Compression.ZipFile]::Open($payload,'Create')
function AddFile($path,$name){
    $null=[IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,(Resolve-Path $path).Path,$name)
}
try{
    AddFile 'backend/target/dronelab-backend-0.1.0-SNAPSHOT.jar' '.lesson/app.jar'
    AddFile "$Output/vc.exe" 'vc.exe'
    AddFile 'installer/NOTICE.txt' 'NOTICE.txt'
    foreach($file in Get-ChildItem "$stage/site" -Recurse -File){
        AddFile $file.FullName ('.lesson/site/'+$file.FullName.Substring("$stage/site/".Length).Replace('\','/'))
    }
    foreach($name in 'Start-Lesson','Stop-Lesson','Teacher-Login','Class-WiFi','Backup-Lesson','Check-Lesson'){
        AddFile "$name.cmd" "$name.cmd"
    }
    foreach($name in 'lesson','check-lesson','backup','class-wifi','install'){
        $src=if($name -eq 'install'){'installer'}else{'infra'}
        # Windows PowerShell 5.1 needs a BOM for Cyrillic.
        [IO.File]::WriteAllText("$stage/$name.ps1",[IO.File]::ReadAllText("$root/$src/$name.ps1"),[Text.UTF8Encoding]::new($true))
        AddFile "$stage/$name.ps1" "infra/$name.ps1"
    }
    foreach($archive in 'java','pg'){
        $source=[IO.Compression.ZipFile]::OpenRead("$Output/$archive.zip")
        try{
            foreach($entry in $source.Entries){
                $name=$entry.FullName
                if(!$entry.Name){continue}
                if($archive -eq 'java'){$name=$name -replace '^[^/]+/','java/'}
                elseif($name -notmatch '^pgsql/(lib/|share/(?!doc/)|server_license.txt$|commandlinetools_3rd_party_licenses.txt$|bin/([^/]+\.dll|(postgres|initdb|pg_ctl|psql|createdb|pg_dump|pg_restore|pg_config|pg_isready)\.exe)$)'){continue}
                $to=$zip.CreateEntry("runtime/$name").Open()
                $from=$entry.Open()
                try{$from.CopyTo($to)}finally{$from.Dispose();$to.Dispose()}
            }
        }finally{$source.Dispose()}
    }
}finally{$zip.Dispose()}
$exe="$stage\Install-DroneLab.exe"
& "$env:windir/Microsoft.NET/Framework64/v4.0.30319/csc.exe" /nologo /codepage:65001 /platform:x64 /target:exe /optimize+ /reference:System.IO.Compression.dll /reference:System.IO.Compression.FileSystem.dll /reference:System.Windows.Forms.dll "/resource:$payload,payload" "/win32manifest:installer\Setup.manifest" "/out:$exe" "installer\Setup.cs"
Check 'C# compiler'
Copy-Item $exe "$Output/Install-DroneLab.exe" -Force
$hash=(Get-FileHash $exe).Hash.ToLowerInvariant()
"$hash  Install-DroneLab.exe"|Set-Content "$Output/Install-DroneLab.exe.sha256" -Encoding ASCII
Write-Host "$Output/Install-DroneLab.exe $hash"
