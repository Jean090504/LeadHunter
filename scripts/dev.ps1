param(
  [Parameter(Mandatory = $true)]
  [ValidateSet('identity', 'gateway', 'discovery', 'crm', 'digital', 'web')]
  [string]$Service
)

$root = Split-Path -Parent $PSScriptRoot
$environmentFile = Join-Path $root '.env'
if ($Service -ne 'web' -and -not (Test-Path -LiteralPath $environmentFile)) {
  throw 'Crie o arquivo .env na raiz a partir de .env.example.'
}

if (Test-Path -LiteralPath $environmentFile) {
  Get-Content -LiteralPath $environmentFile | ForEach-Object {
    if ($_ -and -not $_.StartsWith('#')) {
      $parts = $_ -split '=', 2
      [Environment]::SetEnvironmentVariable($parts[0], $parts[1], 'Process')
    }
  }
}

Set-Location -LiteralPath $root
if ($Service -eq 'discovery') { $env:DATABASE_URL = $env:DISCOVERY_DATABASE_URL }
if ($Service -eq 'crm') { $env:DATABASE_URL = $env:CRM_DATABASE_URL }
$package = switch ($Service) {
  'identity' { '@leadhunter/identity-service' }
  'gateway' { '@leadhunter/api-gateway' }
  'discovery' { '@leadhunter/discovery-service' }
  'crm' { '@leadhunter/crm-service' }
  'digital' { '@leadhunter/digital-intelligence-service' }
  'web' { '@leadhunter/web' }
}
corepack pnpm --filter $package dev
