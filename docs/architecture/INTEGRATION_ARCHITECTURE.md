# CampusOS — External Integration Architecture

**Registry & Adapters:** `apps/api/src/infrastructure/external-adapters.ts`, `payment-gateway.adapter.ts`, `email.adapter.ts`, `storage.adapter.ts`  
**Live Diagnostics Route:** `POST /api/v1/extensions/adapters/:id/test` (surfaced in Web `/super-admin` and `/extensions`)  
**Current Verification Reality:** **`0/12` live external vendor credentials verified locally.** All adapters report honest readiness (`live_configured`, `adapter_ready`, `config_required`, `gated_approval`) and never fake live success.

## 1. Adapter Catalog & Status Matrix

| Category | Provider | Adapter Implementation | Runtime Env Keys Checked | Current Status |
|---|---|---|---|---|
| **Payments** | Razorpay | `PaymentGatewayRegistry` (live HTTP `POST /v1/orders` in prod) | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | `config_required` (sandbox ready) |
| **Payments** | Cashfree | `PaymentGatewayRegistry` (live HTTP `POST /pg/orders` in prod) | `CASHFREE_APP_ID`, `CASHFREE_SECRET_KEY` | `config_required` (sandbox ready) |
| **Payments** | PayU | `PaymentGatewayRegistry` (redirect-signing contract stub) | `PAYU_MERCHANT_KEY`, `PAYU_MERCHANT_SALT` | `config_required` (sandbox only) |
| **Payments** | PhonePe PG | `PaymentGatewayRegistry` (redirect-signing contract stub) | `PHONEPE_MERCHANT_ID`, `PHONEPE_SALT_KEY` | `config_required` (sandbox only) |
| **Payments** | BillDesk | `PaymentGatewayRegistry` (redirect-signing contract stub) | `BILLDESK_MERCHANT_ID`, `BILLDESK_SECRET_KEY` | `config_required` (sandbox only) |
| **SMS (DLT)** | MSG91 | `dispatchSmsDlt()` (live HTTP `control.msg91.com/api/v5/flow/`) | `MSG91_AUTH_KEY`, `MSG91_SENDER_ID` | `config_required` |
| **SMS (DLT)** | Gupshup / Route Mobile / ValueFirst | Catalog check only (no HTTP method yet) | `GUPSHUP_SMS_API_KEY` / `ROUTEMOBILE_*` / `VALUEFIRST_API_KEY` | `config_required` |
| **WhatsApp** | Meta Cloud API | `dispatchWhatsAppTemplate()` (`graph.facebook.com/v21.0`) | `META_WA_TOKEN`, `META_WA_PHONE_NUMBER_ID` | `config_required` |
| **WhatsApp** | Gupshup BSP / AiSensy / Interakt | Catalog check only (no HTTP method yet) | `GUPSHUP_WA_API_KEY` / `AISENSY_API_KEY` / `INTERAKT_API_KEY` | `config_required` |
| **Email** | SMTP / Mailpit | `EmailAdapterRegistry` status check | `SMTP_HOST` | `config_required` |
| **Email** | Amazon SES | `EmailAdapterRegistry` status check | `AWS_SES_REGION`, `AWS_ACCESS_KEY_ID` | `config_required` |
| **Email** | SendGrid | `EmailAdapterRegistry` status check | `SENDGRID_API_KEY` | `config_required` |
| **Email** | Postmark | `EmailAdapterRegistry` status check | `POSTMARK_SERVER_TOKEN` | `config_required` |
| **Push** | FCM | Device registration DB/API ready | `FCM_SERVICE_ACCOUNT_JSON` | `config_required` |
| **Push** | APNs | Device registration DB/API ready | `APNS_KEY_ID` | `config_required` (needs Apple signing) |
| **Maps / GPS** | Google Maps / Mapbox / HERE | Vector route UI live | `GOOGLE_MAPS_API_KEY` / `MAPBOX_ACCESS_TOKEN` | `config_required` |
| **Biometric** | ZKTeco / eSSL | `.NET 10` Edge Agent + HMAC ingest API | Device code + HMAC secret | `adapter_ready` (no `.NET 10` SDK/hardware) |
| **Accounting** | TallyPrime | XML export API + Edge LAN bridge | LAN URL | `adapter_ready` |
| **Storage** | S3 / MinIO | `S3CompatibleStorageAdapter` (tenant-prefixed HMAC URL) | `STORAGE_S3_ENDPOINT`, `STORAGE_S3_ACCESS_KEY`, `STORAGE_S3_SECRET_KEY`, `STORAGE_S3_BUCKET` | `config_required` |
| **Video / LMS** | Meet / Teams / Zoom | Meeting link storage only (no OAuth sync) | Customer OAuth keys | `config_required` |
| **Regulatory** | UDISE+ / CBSE / State Boards | CSV schema exports | N/A | `gated_approval` |

> [!CAUTION]
> **Critical Env-Var Name Drift (`.env.example` vs Runtime Code):**  
> Forensic extraction found **`29` env vars read in code that are missing from `.env.example`**, and **`21` keys in `.env.example` unused in code**. Key collisions causing silent misconfiguration if copied verbatim:
> - **S3 Storage:** `.env.example` defines `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`; code reads `STORAGE_S3_ENDPOINT`, `STORAGE_S3_BUCKET`, `STORAGE_S3_ACCESS_KEY`, `STORAGE_S3_SECRET_KEY`.
> - **WhatsApp:** `.env.example` defines `WHATSAPP_CLOUD_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`; code reads `META_WA_TOKEN`, `META_WA_PHONE_NUMBER_ID`.
> - **Maps:** `.env.example` defines `MAPS_API_KEY`; code reads `GOOGLE_MAPS_API_KEY` / `MAPBOX_ACCESS_TOKEN`.
> - **FCM:** `.env.example` defines `FCM_PROJECT_ID`, `FCM_SERVICE_ACCOUNT_REF`; code reads `FCM_SERVICE_ACCOUNT_JSON`.
> - **Security/Control vars missing from `.env.example`:** `ALLOW_SANDBOX_PAYMENTS`, `DLR_WEBHOOK_SECRET`, `ENABLE_SWAGGER`, `TRUST_PROXY`, `API_RATE_LIMIT_PER_MIN`, `API_SENSITIVE_RATE_LIMIT_PER_MIN`, `REDIS_ENABLED`, `OUTBOX_RELAY_ENABLED`, `OUTBOX_RELAY_INTERVAL_MS`, `PLATFORM_ADMIN_*`.

## 2. Payment Domain Separation & Regulatory Gates

- `PaymentLedgerDomain` strictly isolates `'school_fee_collection'` from `'campusos_saas_billing'`.
- All 5 adapters flag `splitSettlementGated: true` pending provider KYC & RBI review.
- `S3CompatibleStorageAdapter` sanitizes keys (`.replace(/\\/g,'/').replace(/\.\./g,'').replace(/\/+/g,'/').replace(/^\/+/,'')`) and prefixes `org/<organizationId>/...`.
- Note: `S3CompatibleStorageAdapter.createSignedUrl()` builds a **custom HMAC query signature** (`X-CampusOS-Signature`), NOT standard AWS SigV4 presigned URLs — real S3/MinIO endpoints will require AWS SDK SigV4 signing before production go-live.
- `EmailAdapterRegistry` currently implements `getStatuses()` / `getActiveProvider()` without a live `send()` HTTP/SMTP transport method yet.
