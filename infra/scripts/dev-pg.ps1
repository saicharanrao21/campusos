param(
  [ValidateSet('start', 'stop', 'status')]
  [string]$Action = 'start',
  [int]$Port = 5433
)

$PgBin = "C:\Program Files\PostgreSQL\18\bin"
$DataDir = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot "..\.local-pg"))
$LogFile = Join-Path $DataDir "postgres.log"
$InitDb = Join-Path $PgBin "initdb.exe"
$PgCtl = Join-Path $PgBin "pg_ctl.exe"
$Psql = Join-Path $PgBin "psql.exe"

if (-not (Test-Path $PgCtl)) {
  Write-Error "PostgreSQL 18 binaries not found at $PgBin"
  exit 1
}

if ($Action -eq 'stop') {
  if (Test-Path $DataDir) {
    & $PgCtl -D "$DataDir" stop -m fast
  }
  exit $LASTEXITCODE
}

if ($Action -eq 'status') {
  if (Test-Path $DataDir) {
    & $PgCtl -D "$DataDir" status
  } else {
    Write-Output "Not initialized"
  }
  exit $LASTEXITCODE
}

if (-not (Test-Path (Join-Path $DataDir "PG_VERSION"))) {
  if (Test-Path $DataDir) {
    Remove-Item -Recurse -Force $DataDir
  }
  New-Item -ItemType Directory -Force -Path $DataDir | Out-Null
  $pwFile = Join-Path $env:TEMP "campusos_pg_pw.txt"
  [System.IO.File]::WriteAllText($pwFile, "change_me_local_owner_password`n", [System.Text.UTF8Encoding]::new($false))
  & $InitDb -D "$DataDir" -U campusos_owner -A scram-sha-256 "--pwfile=$pwFile" -E UTF8 --locale=C
  Remove-Item -Force $pwFile -ErrorAction SilentlyContinue
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

$confFile = Join-Path $DataDir "postgresql.conf"
if (Test-Path $confFile) {
  $conf = Get-Content $confFile -Raw
  if ($conf -notmatch "(?m)^port = $Port\b") {
    Add-Content -Path $confFile -Value "`nport = $Port`nlisten_addresses = '127.0.0.1,::1'`n"
  }
}

$statusOut = & $PgCtl -D "$DataDir" status 2>&1
if ($LASTEXITCODE -ne 0) {
  & $PgCtl -D "$DataDir" -l "$LogFile" start
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

$env:PGPASSWORD = "change_me_local_owner_password"
$exists = & $Psql -h localhost -p $Port -U campusos_owner -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname = 'campusos_dev'"
if ($exists -ne '1') {
  & $Psql -h localhost -p $Port -U campusos_owner -d postgres -c "CREATE DATABASE campusos_dev OWNER campusos_owner;"
}
$testExists = & $Psql -h localhost -p $Port -U campusos_owner -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname = 'campusos_test'"
if ($testExists -ne '1') {
  & $Psql -h localhost -p $Port -U campusos_owner -d postgres -c "CREATE DATABASE campusos_test OWNER campusos_owner;"
}

Write-Output "PostgreSQL dev/test cluster ready on localhost:$Port"
