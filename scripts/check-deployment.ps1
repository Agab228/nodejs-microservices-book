param([ValidateSet('All','Compose','Kubernetes')][string]$Mode='All')
$ErrorActionPreference='Stop'
$OutputEncoding=New-Object System.Text.UTF8Encoding($false)
$project=Split-Path -Parent $PSScriptRoot
$root=Split-Path -Parent $project
$tools=Join-Path $root 'tools'
$reports=Join-Path $root 'reports'
$env:PATH="$tools\node;$tools\docker-desktop\resources\bin;$tools;$env:PATH"
$env:KUBECONFIG=Join-Path $root 'runtime\kubeconfig.yaml'
Set-Location $project
function Checked([string]$Executable,[string[]]$Arguments,[string]$LogName) {
 $savedPreference=$ErrorActionPreference
 $ErrorActionPreference='Continue'
 try {
  if($LogName) { & $Executable @Arguments 2>&1 | Tee-Object -FilePath (Join-Path $reports $LogName) | Out-Host }
  else { & $Executable @Arguments | Out-Host }
  $code=$LASTEXITCODE
 } finally { $ErrorActionPreference=$savedPreference }
 if($code -ne 0){throw "$Executable failed with exit code $code"}
}
Checked 'docker.exe' @('info','--format','{{.ServerVersion}}') ''
Checked 'node.exe' @('scripts/local.cjs','stop') ''
if($Mode -in @('All','Compose')) {
 Checked 'docker.exe' @('compose','up','--build','-d') 'docker-compose-build.log'
 Checked 'node.exe' @('-e',"(async()=>{for(const [port,name] of [[9000,'account'],[9001,'auth'],[9002,'transaction']]){let ok=false;for(let i=0;i<120;i++){try{const r=await fetch('http://127.0.0.1:'+port+'/api/'+name+'/health',{signal:AbortSignal.timeout(2000)});if(r.ok){ok=true;break}}catch{}await new Promise(r=>setTimeout(r,2000))}if(!ok)throw Error(name+' not ready')}})().catch(e=>{console.error(e);process.exit(1)})") 'docker-readiness.log'
 Checked 'node.exe' @('scripts/integration.cjs') 'docker-integration.log'
 Copy-Item -LiteralPath (Join-Path $reports 'integration.json') -Destination (Join-Path $reports 'docker-integration.json') -Force
 Checked 'docker.exe' @('compose','ps') 'docker-compose-status.txt'
 if($Mode -eq 'All'){Checked 'docker.exe' @('compose','down') 'docker-compose-down.log'}
}
if($Mode -in @('All','Kubernetes')) {
 foreach($service in @('account','auth','transaction')) {
  Checked 'docker.exe' @('build','--build-arg',"SERVICE=$service",'-t',"book-${service}:local",'.') "docker-build-$service.log"
 }
 $ErrorActionPreference='Continue'; $clusters=@(& kind.exe get clusters 2>$null); $ErrorActionPreference='Stop'
 if($clusters -notcontains 'nodejs-book') {
  Checked 'kind.exe' @('create','cluster','--name','nodejs-book','--image','kindest/node:v1.34.0','--kubeconfig',$env:KUBECONFIG,'--wait','180s') 'kind-create.log'
 } elseif(-not (Test-Path -LiteralPath $env:KUBECONFIG)) {throw 'Cluster nodejs-book already exists without the project kubeconfig; inspect it before reusing'}
 Checked 'kind.exe' @('load','docker-image','book-account:local','book-auth:local','book-transaction:local','--name','nodejs-book') 'kind-images.log'
 $namespace=Join-Path $root 'work\installation\namespace.yaml'
 @('apiVersion: v1','kind: Namespace','metadata:','  name: nodejs-book') | Set-Content -LiteralPath $namespace -Encoding ASCII
 Checked 'kubectl.exe' @('apply','-f',$namespace) ''
 Checked 'node.exe' @('scripts/generate-k8s-secret.cjs') ''
 Checked 'kubectl.exe' @('apply','-f','k8s/secret.local.yaml') ''
 Checked 'kubectl.exe' @('apply','-f','k8s/resources.yaml') 'kubernetes-apply.log'
 foreach($service in @('postgres','redis','kafka','account','auth','transaction')) {
  Checked 'kubectl.exe' @('-n','nodejs-book','rollout','status',"deployment/$service",'--timeout=300s') "kubernetes-ready-$service.log"
 }
 $pod=(& kubectl.exe -n nodejs-book get pods -l app=account -o 'jsonpath={.items[0].metadata.name}').Trim()
 if($LASTEXITCODE -ne 0 -or -not $pod){throw 'Account pod not found'}
 $test=Get-Content 'scripts/integration.cjs' -Raw -Encoding UTF8
 $test | & kubectl.exe -n nodejs-book exec -i $pod -- sh -c 'cat > /tmp/book-integration.cjs'
 if($LASTEXITCODE -ne 0){throw 'Could not copy integration script'}
 Checked 'kubectl.exe' @('-n','nodejs-book','exec',$pod,'--','env','NODE_PATH=/app/node_modules','ACCOUNT_API=http://account:9000/api/account','AUTH_API=http://auth:9001/api/auth','TRANSACTION_API=http://transaction:9002/api/transaction','TEST_DB_HOST=postgres','TEST_DB_PORT=5432','TEST_KAFKA_BROKERS=kafka:9092','BOOK_REPORT_DIR=/tmp/book-reports','node','/tmp/book-integration.cjs') 'kubernetes-integration.log'
 $result=& kubectl.exe -n nodejs-book exec $pod -- cat /tmp/book-reports/integration.json
 if($LASTEXITCODE -ne 0){throw 'Could not read integration result'}
 $result | Set-Content -LiteralPath (Join-Path $reports 'kubernetes-integration.json') -Encoding UTF8
 # Migrations are complete before adding a second application replica.
 Checked 'kubectl.exe' @('-n','nodejs-book','scale','deployment/account','--replicas=2') ''
 Checked 'kubectl.exe' @('-n','nodejs-book','rollout','status','deployment/account','--timeout=180s') 'kubernetes-scale.log'
 Checked 'kubectl.exe' @('-n','nodejs-book','get','deployments,pods,services,pvc','-o','wide') 'kubernetes-status.txt'
}
Write-Host 'Deployment checks finished. Results saved in reports.'



