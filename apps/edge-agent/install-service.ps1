param(
  [ValidateSet('install', 'uninstall', 'status')]
  [string]$Action = 'status',
  [string]$InstallDir = 'C:\ProgramData\CampusOS\EdgeAgent',
  [string]$ServiceName = 'CampusOS Edge Agent'
)

$ErrorActionPreference = 'Stop'

if ($Action -eq 'status') {
  Get-Service -Name $ServiceName -ErrorAction SilentlyContinue | Format-Table -AutoSize
  exit 0
}

if ($Action -eq 'uninstall') {
  Stop-Service -Name $ServiceName -ErrorAction SilentlyContinue
  & sc.exe delete $ServiceName
  exit $LASTEXITCODE
}

$exe = Join-Path $InstallDir 'CampusOsEdgeAgent.exe'
if (-not (Test-Path $exe)) {
  throw "Edge Agent executable not found at $exe. Run dotnet publish -c Release -r win-x64 first."
}
foreach ($v in @('CAMPUSOS_API_BASE', 'DEVICE_CODE', 'DEVICE_TOKEN', 'HMAC_SECRET', 'EDGE_QUEUE_KEY')) {
  if (-not [Environment]::GetEnvironmentVariable($v, 'Machine')) {
    Write-Warning "Machine environment variable $v is not set yet. Configure it before starting the service."
  }
}
& sc.exe create $ServiceName "binPath=" "`"$exe`"" "start=" "auto"
& sc.exe description $ServiceName "CampusOS biometric, QR, and TallyPrime offline synchronization edge agent."
Write-Host "Service '$ServiceName' registered. Run Start-Service -Name '$ServiceName' once environment variables are set."
