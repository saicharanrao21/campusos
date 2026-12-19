# CampusOS Windows Edge Agent (`.NET 10`)

Windows Service & offline synchronization bridge for approved biometric terminals (`ZKTeco`, `eSSL`) and `TallyPrime` LAN XML Server.

## Status
- Source implemented (`Program.cs`, AES-256-GCM encrypted SQLite `EdgeQueueStore.cs`, `DeviceConnectors.cs`, `EdgeSyncService.cs`).
- **Not compiled on this workstation** (`.NET 10` SDK absent). Build and validate on a Windows `.NET 10 LTS` runner with physical terminal hardware before production rollout.

## Required Environment Variables (Never Commit Secrets)
- `CAMPUSOS_API_BASE` — e.g. `https://api.your-school.in/api/v1`
- `DEVICE_CODE`, `DEVICE_TOKEN`, `HMAC_SECRET` — issued from `/integrations`
- `EDGE_QUEUE_KEY` — high-entropy secret for AES-256-GCM offline SQLite queue encryption
- Optional connectors: `EDGE_ZKTECO_HOST`, `EDGE_ESSL_ENDPOINT`, `EDGE_TALLY_LAN_URL`

## Build & Windows Service Install (`.NET 10` Host)
```powershell
dotnet publish -c Release -r win-x64 --self-contained false -o C:\ProgramData\CampusOS\EdgeAgent
sc.exe create "CampusOS Edge Agent" binPath= "C:\ProgramData\CampusOS\EdgeAgent\CampusOsEdgeAgent.exe" start= auto
sc.exe start "CampusOS Edge Agent"
```
