$ErrorActionPreference = 'Stop'
$base = 'http://127.0.0.1:3000/api/v1'
$email = 'fixture+' + [guid]::NewGuid().ToString('N') + '@example.test'
$otherEmail = 'fixture+' + [guid]::NewGuid().ToString('N') + '@example.test'
$password = 'Temporary-Test-Password-123!'
$organizationId = $null
try {
  $credentials = @{ email = $email; password = $password } | ConvertTo-Json
  $null = Invoke-RestMethod -Method Post -Uri "$base/auth/register" -ContentType 'application/json' -Body $credentials
  $tokens = Invoke-RestMethod -Method Post -Uri "$base/auth/login" -ContentType 'application/json' -Body $credentials
  $headers = @{ Authorization = 'Bearer ' + $tokens.accessToken }
  $organization = Invoke-RestMethod -Method Post -Uri "$base/organizations" -Headers $headers -ContentType 'application/json' -Body (@{ name = 'Organização fixture de teste' } | ConvertTo-Json)
  $organizationId = $organization.id
  $batch = @{ sourceName = 'Fonte fixture de teste'; rightsConfirmed = $true; retentionDays = 90; idempotencyKey = [guid]::NewGuid().ToString(); companies = @(@{ name = 'Empresa fixture'; city = 'Recife'; state = 'PE'; segment = 'Serviços'; externalId = 'http-fixture-1' }) } | ConvertTo-Json -Depth 6
  $import = Invoke-RestMethod -Method Post -Uri "$base/organizations/$organizationId/companies/import" -Headers $headers -ContentType 'application/json' -Body $batch
  $list = Invoke-RestMethod -Method Get -Uri "$base/organizations/$organizationId/companies?city=Recife" -Headers $headers
  $replay = Invoke-RestMethod -Method Post -Uri "$base/organizations/$organizationId/companies/import" -Headers $headers -ContentType 'application/json' -Body $batch
  if ($import.insertedCount -ne 1 -or $list.total -ne 1 -or -not $replay.replayed) { throw 'Falha no fluxo HTTP de descoberta' }
  $otherCredentials = @{ email = $otherEmail; password = $password } | ConvertTo-Json
  $null = Invoke-RestMethod -Method Post -Uri "$base/auth/register" -ContentType 'application/json' -Body $otherCredentials
  $otherTokens = Invoke-RestMethod -Method Post -Uri "$base/auth/login" -ContentType 'application/json' -Body $otherCredentials
  try {
    $null = Invoke-RestMethod -Method Get -Uri "$base/organizations/$organizationId/companies" -Headers @{ Authorization = 'Bearer ' + $otherTokens.accessToken }
    throw 'Isolamento entre usuários falhou'
  } catch {
    if ([int]$_.Exception.Response.StatusCode -ne 403) { throw }
  }
  try {
    $null = Invoke-RestMethod -Method Post -Uri "$base/organizations/$organizationId/companies/import" -Headers @{ Authorization = 'Bearer ' + $otherTokens.accessToken } -ContentType 'application/json' -Body $batch
    throw 'Isolamento da importação falhou'
  } catch {
    if ([int]$_.Exception.Response.StatusCode -ne 403) { throw }
  }
  $erased = Invoke-RestMethod -Method Delete -Uri "$base/organizations/$organizationId/companies" -Headers $headers -ContentType 'application/json' -Body (@{ confirmOrganizationId = $organizationId } | ConvertTo-Json)
  if ($erased.deletedCompanies -ne 1 -or $erased.deletedBatches -ne 1 -or (Invoke-RestMethod -Method Get -Uri "$base/organizations/$organizationId/companies" -Headers $headers).total -ne 0) { throw 'Falha na exclusão HTTP' }
  'Fluxo HTTP de importação, filtro, replay, isolamento e exclusão passou.'
} finally {
  $lines = Get-Content (Join-Path (Split-Path -Parent $PSScriptRoot) '.env')
  $identityUrl = (($lines | Where-Object { $_ -like 'DATABASE_URL=*' }) -split '=', 2)[1]
  $discoveryUrl = (($lines | Where-Object { $_ -like 'DISCOVERY_DATABASE_URL=*' }) -split '=', 2)[1]
  $psql = 'C:\Program Files\PostgreSQL\17\bin\psql.exe'
  foreach ($entry in @(@($discoveryUrl, "DELETE FROM `"ImportBatch`" WHERE `"organizationId`" = '$organizationId'; DELETE FROM `"Company`" WHERE `"organizationId`" = '$organizationId'; DELETE FROM `"ErasureEvent`" WHERE `"organizationId`" = '$organizationId';"), @($identityUrl, "DELETE FROM `"User`" WHERE email IN ('$email', '$otherEmail'); DELETE FROM `"Organization`" WHERE id = '$organizationId';"))) {
    $uri = [uri]$entry[0]
    $env:PGPASSWORD = $uri.UserInfo.Split(':')[1]
    $sqlFile = [System.IO.Path]::GetTempFileName()
    try {
      [System.IO.File]::WriteAllText($sqlFile, $entry[1], [System.Text.UTF8Encoding]::new($false))
      & $psql -U leadhunter -h $uri.Host -d $uri.AbsolutePath.TrimStart('/') -v ON_ERROR_STOP=1 -f $sqlFile | Out-Null
    } finally { Remove-Item -LiteralPath $sqlFile -ErrorAction SilentlyContinue }
    if ($LASTEXITCODE -ne 0) { throw 'Falha na limpeza da fixture HTTP' }
  }
  Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
}
