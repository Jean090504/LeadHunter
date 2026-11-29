param(
  [Parameter(Mandatory = $true)]
  [ValidateSet('start', 'status', 'stop')]
  [string]$Action
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$stateDirectory = Join-Path $root '.local-run'
$stateFile = Join-Path $stateDirectory 'processes.json'
$services = @(
  @{ Name = 'identity'; Port = 3001; Health = 'http://127.0.0.1:3001/api/v1/health/ready'; Folder = 'services/identity-service'; Arguments = @('dist/main.js') },
  @{ Name = 'discovery'; Port = 3002; Health = 'http://127.0.0.1:3002/api/v1/health'; Folder = 'services/discovery-service'; Arguments = @('dist/main.js') },
  @{ Name = 'crm'; Port = 3003; Health = 'http://127.0.0.1:3003/api/v1/health'; Folder = 'services/crm-service'; Arguments = @('dist/main.js') },
  @{ Name = 'digital'; Port = 3004; Health = 'http://127.0.0.1:3004/api/v1/health'; Folder = 'services/digital-intelligence-service'; Arguments = @('dist/main.js') },
  @{ Name = 'gateway'; Port = 3000; Health = 'http://127.0.0.1:3000/api/v1/health/live'; Folder = 'services/api-gateway'; Arguments = @('dist/main.js') },
  @{ Name = 'web'; Port = 5173; Health = 'http://127.0.0.1:5173/'; Folder = 'apps/web'; Arguments = @('node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', '5173', '--strictPort') }
)

function Get-ManagedProcess($entry) {
  $process = Get-Process -Id $entry.id -ErrorAction SilentlyContinue
  if ($process -and ([string]$process.StartTime.ToUniversalTime().Ticks) -eq ([string]$entry.startedTicks)) { return $process }
  return $null
}

function Stop-ManagedProcesses($entries) {
  foreach ($entry in @($entries) | Sort-Object -Property order -Descending) {
    $process = Get-ManagedProcess $entry
    if ($process) { Stop-Process -Id $process.Id -ErrorAction SilentlyContinue }
  }
}

if ($Action -eq 'stop') {
  if (-not (Test-Path -LiteralPath $stateFile)) { Write-Output 'Nenhuma instância local gerenciada está registrada.'; exit 0 }
  $state = Get-Content -LiteralPath $stateFile -Raw | ConvertFrom-Json
  $entries = @($state.processes)
  Stop-ManagedProcesses $entries
  Remove-Item -LiteralPath $stateFile
  Write-Output 'Processos locais gerenciados encerrados.'
  exit 0
}

if ($Action -eq 'status') {
  if (-not (Test-Path -LiteralPath $stateFile)) { Write-Output 'Nenhuma instância local gerenciada está registrada.'; exit 1 }
  $state = Get-Content -LiteralPath $stateFile -Raw | ConvertFrom-Json
  $entries = @($state.processes)
  $allHealthy = $true
  foreach ($service in $services) {
    $entry = $entries | Where-Object { $_.name -eq $service.Name } | Select-Object -First 1
    $process = if ($entry) { Get-ManagedProcess $entry } else { $null }
    $healthy = $false
    if ($process) { try { $healthy = (Invoke-WebRequest -Uri $service.Health -UseBasicParsing -TimeoutSec 2).StatusCode -eq 200 } catch { $healthy = $false } }
    if (-not $healthy) { $allHealthy = $false }
    Write-Output "$($service.Name): $(if ($healthy) { 'pronto' } else { 'indisponível' })"
  }
  if ($allHealthy) { exit 0 }
  exit 1
}

if (Test-Path -LiteralPath $stateFile) {
  $state = Get-Content -LiteralPath $stateFile -Raw | ConvertFrom-Json
  $active = @($state.processes | Where-Object { Get-ManagedProcess $_ })
  if ($active.Count -gt 0) { throw 'Há uma instância gerenciada em execução. Use status ou stop antes de iniciar outra.' }
  # Após reiniciar o Windows, os PIDs registrados deixam de representar processos gerenciados.
  Remove-Item -LiteralPath $stateFile
  Write-Output 'Registro da instância anterior removido.'
}
$environmentFile = Join-Path $root '.env'
if (-not (Test-Path -LiteralPath $environmentFile)) { throw 'Crie .env na raiz a partir de .env.example.' }
Get-Content -LiteralPath $environmentFile | ForEach-Object {
  if ($_ -and -not $_.StartsWith('#')) {
    $parts = $_ -split '=', 2
    [Environment]::SetEnvironmentVariable($parts[0], $parts[1], 'Process')
  }
}

foreach ($pair in @(@('DATABASE_URL', 'identity'), @('DISCOVERY_DATABASE_URL', 'discovery'), @('CRM_DATABASE_URL', 'crm'))) {
  $value = [Environment]::GetEnvironmentVariable($pair[0], 'Process')
  if (-not $value) { throw "$($pair[0]) é obrigatório." }
  $uri = [Uri]$value
  if ($uri.Host -notin @('localhost', '127.0.0.1') -or $uri.AbsolutePath -ne "/$($pair[1])") { throw "$($pair[0]) deve apontar para o banco local $($pair[1])." }
}
$identityDatabaseUrl = $env:DATABASE_URL
if (-not $env:JWT_SECRET -or $env:JWT_SECRET.Length -lt 32 -or -not $env:SUPPRESSION_SECRET -or $env:SUPPRESSION_SECRET.Length -lt 32) { throw 'Configure JWT_SECRET e SUPPRESSION_SECRET com pelo menos 32 caracteres.' }
$node = (Get-Command node -ErrorAction Stop).Source
foreach ($service in $services) {
  if (Get-NetTCPConnection -LocalPort $service.Port -State Listen -ErrorAction SilentlyContinue) { throw "A porta $($service.Port) já está em uso; não vou interromper outro processo." }
}
New-Item -ItemType Directory -Path $stateDirectory -Force | Out-Null
Push-Location $root
$started = @()
try {
  corepack pnpm build
  if ($LASTEXITCODE -ne 0) { throw 'O build falhou.' }
  foreach ($migration in @(@('@leadhunter/identity-service', $env:DATABASE_URL), @('@leadhunter/discovery-service', $env:DISCOVERY_DATABASE_URL), @('@leadhunter/crm-service', $env:CRM_DATABASE_URL))) {
    $env:DATABASE_URL = $migration[1]
    corepack pnpm --filter $migration[0] exec prisma migrate deploy
    if ($LASTEXITCODE -ne 0) { throw "Migration de $($migration[0]) falhou." }
  }
  foreach ($service in $services) {
    if ($service.Name -eq 'identity') { $env:DATABASE_URL = $identityDatabaseUrl }
    if ($service.Name -eq 'discovery') { $env:DATABASE_URL = $env:DISCOVERY_DATABASE_URL }
    if ($service.Name -eq 'crm') { $env:DATABASE_URL = $env:CRM_DATABASE_URL }
    $folder = Join-Path $root $service.Folder
    $process = Start-Process -FilePath $node -ArgumentList $service.Arguments -WorkingDirectory $folder -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $stateDirectory "$($service.Name).out.log") -RedirectStandardError (Join-Path $stateDirectory "$($service.Name).err.log")
    $started += @{ name = $service.Name; id = $process.Id; startedTicks = [string]$process.StartTime.ToUniversalTime().Ticks; order = $started.Count }
  }
  foreach ($service in $services) {
    $ready = $false
    for ($attempt = 0; $attempt -lt 30; $attempt++) {
      try { $ready = (Invoke-WebRequest -Uri $service.Health -UseBasicParsing -TimeoutSec 2).StatusCode -eq 200 } catch { Start-Sleep -Milliseconds 500 }
      if ($ready) { break }
    }
    if (-not $ready) { throw "$($service.Name) não ficou pronto. Consulte .local-run/$($service.Name).err.log." }
  }
  @{ processes = $started } | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $stateFile -Encoding utf8
  Write-Output 'LeadHunter local pronto em http://localhost:5173'
} catch {
  Stop-ManagedProcesses $started
  throw
} finally { Pop-Location }
