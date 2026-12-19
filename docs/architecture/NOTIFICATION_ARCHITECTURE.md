# CampusOS — Notification & Communication Architecture

**Authoritative Module:** `apps/api/src/modules/communication/` (`16` routes, `1,354` service LOC)  
**Web Surface:** `/communication`  
**Mobile Surfaces:** Parent App (`Messages`), Student App (`Messages`), Teacher App (`Messages`)

## 1. Channels, Governance & Data Model

Schema (`apps/api/src/database/schema/communication.ts`):
- `communication_providers` (provider routing/priority config per org)
- `communication_campaigns` (bulk broadcasts & scheduled messages)
- `delivery_attempts` (per-recipient channel attempt status & fallback tracking)
- `communication_threads` + `communication_thread_messages` (two-way parent/teacher/school threads)
- `communication_policies` (quiet hours, opt-out consent, emergency bypass policy)
- `communication_wallets` + `communication_usage_ledger` (SMS/WhatsApp metering & credit ledger)
- Device push registrations (`POST /api/v1/communication/push-devices`)

## 2. Delivery & Failover Flow

```mermaid
flowchart LR
  Req["Broadcast / Inbox / Thread / Alert"] --> Policy["Policy & Quiet-Hours Check (emergency bypass supported)"]
  Policy --> Primary["Primary Channel (WhatsApp / Push / Email / SMS)"]
  Primary --> Attempt["delivery_attempts (persisted)"]
  Attempt --> DLR["DLR Webhook (HMAC via DLR_WEBHOOK_SECRET + resolve_dlr_message_scope)"]
  DLR -->|"failed / timeout"| Fallback["communication.dlr.fallback_sms.v1 / message.fallback_sms.v1"]
  Attempt --> Inbox["In-App Inbox (GET /communication/overview, POST /inbox/:id/ack)"]
```

## 3. Security Controls Verified

- **DLR Webhook Verification**: Validates HMAC signature with `DLR_WEBHOOK_SECRET` and resolves tenant scope safely using `SECURITY DEFINER` SQL function `resolve_dlr_message_scope(p_provider_msg_id)`.
- **Push Registration**: `POST /communication/push-devices` binds device tokens strictly to the authenticated user/tenant.
- **No Unofficial Automation**: Official Meta Cloud API / BSP adapters only; TRAI DLT entity/header/template compliance noted across all SMS providers.

## 4. Gaps & Unfinished Wiring

1. **Outbox alerts not auto-dispatched**: `academics.service.ts` writes `communication.absent_alert.requested.v1` and `exams.service.ts` writes `exams.results.published.v1`, but `communication.service.ts` does **not** subscribe to `OutboxRelayService` to enqueue outbound pushes/SMS automatically.
2. **Email `send()` transport missing**: `EmailAdapterRegistry` checks env configuration status only; SMTP/SES/SendGrid/Postmark sending is not yet implemented.
3. **Only MSG91 & Meta WA have HTTP dispatch functions** (`dispatchSmsDlt`, `dispatchWhatsAppTemplate`); Gupshup/Route Mobile/ValueFirst/AiSensy/Interakt/FCM/APNs lack live outbound client code.
4. **Mobile push registration unused**: `campusos_core.dart` exposes `registerPushDevice()`, but none of the 4 Flutter apps invoke it on login or startup.
5. **No live credential verification**: `0/12` external messaging providers are configured locally.
6. **Communication wallet naming check**: Verify `communication_wallets` is strictly SaaS outbound message metering (usage ledger) and cannot hold end-user/parent stored value.
