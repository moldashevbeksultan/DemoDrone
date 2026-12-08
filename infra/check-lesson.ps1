param([string]$DataRoot=(Join-Path $env:LOCALAPPDATA 'DroneLabClassroom'))
$ErrorActionPreference='Stop'
$file=Join-Path $DataRoot 'server.json'
if (!(Test-Path -LiteralPath $file)) {
    Write-Host 'Start-Lesson.cmd has not run yet. Start it first.' -ForegroundColor Yellow
    exit 1
}
$state=Get-Content -Raw -LiteralPath $file | ConvertFrom-Json
$url=[uri]$state.url
$server=Get-Process -Id $state.process -ErrorAction SilentlyContinue
if (!$server -or $server.ProcessName -ne 'java' -or $server.StartTime.ToUniversalTime().Ticks.ToString() -ne $state.started) {
    Write-Host 'The lesson server is stopped. Run Start-Lesson.cmd.' -ForegroundColor Yellow
    exit 1
}
$address=Get-NetIPAddress -IPAddress $url.Host -AddressFamily IPv4 -ErrorAction SilentlyContinue
if (!$address) {
    Write-Host 'The laptop address changed. Run Start-Lesson.cmd again and show the new QR code.' -ForegroundColor Yellow
    exit 1
}
try {
    $health=Invoke-RestMethod "$($state.url)/actuator/health" -TimeoutSec 5
    $page=Invoke-WebRequest "$($state.url)/register" -UseBasicParsing -TimeoutSec 5
    $catalog=Invoke-RestMethod "$($state.url)/api/v1/drones?size=1" -TimeoutSec 5
    if ($health.status -ne 'UP' -or !$page.Content.Contains('id="root"') -or !$catalog.content.Count) {
        throw 'The server, registration page or catalog is unavailable.'
    }
} catch {
    Write-Host "Check failed. Restart the lesson and inspect $DataRoot\server.log" -ForegroundColor Red
    exit 1
}
Write-Host 'OK on this laptop: server, registration page and catalog.' -ForegroundColor Green
Write-Host "Teacher QR page: http://127.0.0.1:$($url.Port)/join"
Write-Host "Student link: $($state.url)/register"
$rule=Get-NetFirewallRule -PolicyStore ActiveStore -Name DroneLab-Classroom-Local -ErrorAction SilentlyContinue
$matchesLesson=$false
if ($rule -and $rule.Enabled -eq 'True' -and $rule.Action -eq 'Allow' -and $rule.Direction -eq 'Inbound') {
    $port=$rule | Get-NetFirewallPortFilter
    $ip=$rule | Get-NetFirewallAddressFilter
    $app=$rule | Get-NetFirewallApplicationFilter
    $nic=$rule | Get-NetFirewallInterfaceFilter
    $matchesLesson=($port.LocalPort -contains [string]$url.Port) -and
        ($ip.LocalAddress -contains $url.Host) -and ($nic.InterfaceAlias -contains $address.InterfaceAlias) -and
        ([Environment]::ExpandEnvironmentVariables($app.Program) -eq $server.Path)
}
if ($matchesLesson) {
    Write-Host 'The classroom firewall rule matches this server.' -ForegroundColor Green
} else {
    Write-Host 'No matching classroom firewall rule. If phones cannot connect, run Class-WiFi.cmd and approve the Windows prompt.' -ForegroundColor Yellow
}
Write-Host 'Test the student link from a phone on the same Wi-Fi. This laptop cannot verify access through the router.'
