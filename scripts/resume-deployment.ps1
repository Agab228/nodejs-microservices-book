$ErrorActionPreference='Stop'
$project=Split-Path -Parent $PSScriptRoot
$root=Split-Path -Parent $project
$tools=Join-Path $root 'tools'
$env:PATH="$tools\node;$tools\docker-desktop\resources\bin;$tools;$env:PATH"
$env:DOCKER_HOST='npipe:////./pipe/dockerDesktopLinuxEngine'
$env:DOCKER_CONTEXT=$null
Set-Location $project
if(-not (Get-CimInstance Win32_ComputerSystem).HypervisorPresent){throw 'Windows hypervisor is not running. Restart Windows before continuing.'}
$desktop=Join-Path $tools 'docker-desktop\Docker Desktop.exe'
if(-not (Test-Path -LiteralPath $desktop)){throw 'Docker Desktop installation is incomplete; inspect work/installation/status.json'}
Start-Process -FilePath $desktop -WindowStyle Hidden
$ready=$false
for($i=0;$i -lt 60;$i++){
 $savedPreference=$ErrorActionPreference;$ErrorActionPreference='Continue'
 & docker.exe info --format '{{.ServerVersion}}' 2>$null | Out-Null
 $code=$LASTEXITCODE;$ErrorActionPreference=$savedPreference
 if($code -eq 0){$ready=$true;break}
 Start-Sleep -Seconds 5
}
if(-not $ready){throw 'Docker engine did not become ready. Inspect Docker Desktop status.'}
& (Join-Path $project 'scripts\check-deployment.ps1') -Mode All
$files=@('docker-integration.json','kubernetes-integration.json')
$results=foreach($name in $files){$p=Join-Path $root "reports\$name";if(-not (Test-Path -LiteralPath $p)){throw "Missing $name"};$report=Get-Content -LiteralPath $p -Raw | ConvertFrom-Json;if($report.status -ne 'passed'){throw "$name did not pass"};[ordered]@{environment=$name;checks=$report.total;status=$report.status}}
[ordered]@{completed=(Get-Date).ToString('o');status='passed';results=@($results)} | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath (Join-Path $root 'reports\deployment.json') -Encoding UTF8
Write-Host 'Docker and Kubernetes checks completed. Reports are saved on F.'
