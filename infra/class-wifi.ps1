param([switch]$Remove,[string]$StatePath=(Join-Path $env:LOCALAPPDATA 'DroneLabClassroom\server.json'))
$ErrorActionPreference='Stop'
$rule='DroneLab-Classroom-Local'
$principal=New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
if(!$principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)){
    $arguments='-NoProfile -ExecutionPolicy Bypass -File "' + $PSCommandPath + '"'
    $arguments += ' -StatePath "' + $StatePath + '"'
    if($Remove){$arguments+=' -Remove'}
    $child=Start-Process powershell.exe -Verb RunAs -ArgumentList $arguments -WindowStyle Hidden -Wait -PassThru
    if($child.ExitCode){throw 'Windows could not apply the classroom rule. Ask the laptop administrator.'}
    Write-Host 'Classroom firewall setting updated.'
    return
}
$existing=Get-NetFirewallRule -Name $rule -ErrorAction SilentlyContinue
if($Remove){
    if($existing){Remove-NetFirewallRule -Name $rule}
    return
}
$state=Get-Content -Raw -LiteralPath $StatePath | ConvertFrom-Json
$server=Get-Process -Id $state.process
$url=[uri]$state.url
if($server.ProcessName -ne 'java' -or $server.StartTime.ToUniversalTime().Ticks.ToString() -ne $state.started){throw 'Start the lesson first.'}
$address=Get-NetIPAddress -AddressFamily IPv4 -IPAddress $url.Host
if(!$address -or $url.Port -lt 1024 -or $url.Port -eq 5432){throw 'Invalid classroom address.'}
$listener=Get-NetTCPConnection -LocalPort $url.Port -State Listen | Where-Object OwningProcess -eq $server.Id
if(!$listener){throw 'No classroom listener.'}
if($existing){Remove-NetFirewallRule -Name $rule}
New-NetFirewallRule -Name $rule -DisplayName 'DRONE LAB classroom (local subnet)' -Direction Inbound -Action Allow -Protocol TCP -LocalPort $url.Port -LocalAddress $address.IPAddress -RemoteAddress LocalSubnet -InterfaceAlias $address.InterfaceAlias -Program $server.Path -Profile Any | Out-Null
