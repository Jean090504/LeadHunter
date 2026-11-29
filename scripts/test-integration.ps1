$root = Split-Path -Parent $PSScriptRoot
$environmentFile = Join-Path $root '.env'
if (-not (Test-Path -LiteralPath $environmentFile)) { throw 'Crie o arquivo .env na raiz.' }

Get-Content -LiteralPath $environmentFile | ForEach-Object {
  if ($_ -and -not $_.StartsWith('#')) {
    $parts = $_ -split '=', 2
    [Environment]::SetEnvironmentVariable($parts[0], $parts[1], 'Process')
  }
}

$databaseUrl = [Uri]$env:DATABASE_URL
if ($databaseUrl.AbsolutePath -ne '/identity') { throw 'DATABASE_URL deve apontar para o banco identity.' }
$env:TEST_DATABASE_URL = $env:DATABASE_URL.Replace('/identity?', '/identity_test?')
$env:TEST_DISCOVERY_DATABASE_URL = $env:DISCOVERY_DATABASE_URL.Replace('/discovery?', '/discovery_test?')
$env:TEST_CRM_DATABASE_URL = $env:CRM_DATABASE_URL.Replace('/crm?', '/crm_test?')
$env:DATABASE_URL = $env:TEST_DATABASE_URL

Set-Location -LiteralPath $root
corepack pnpm --filter @leadhunter/identity-service exec prisma migrate deploy
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
$env:DATABASE_URL = $env:TEST_DISCOVERY_DATABASE_URL
corepack pnpm --filter @leadhunter/discovery-service exec prisma migrate deploy
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
$env:DATABASE_URL = $env:TEST_CRM_DATABASE_URL
corepack pnpm --filter @leadhunter/crm-service exec prisma migrate deploy
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
$env:DATABASE_URL = $env:TEST_DATABASE_URL
corepack pnpm test
exit $LASTEXITCODE
