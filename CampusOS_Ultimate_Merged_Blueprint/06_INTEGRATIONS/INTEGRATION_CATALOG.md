# Integration Catalogue

Every provider uses an adapter interface with sandbox mode, credential lifecycle, health checks, webhook verification, retries, delivery logs, usage/cost attribution, failover and runbook.

## Payments
Candidates: Razorpay, Cashfree, PayU, PhonePe PG, BillDesk/bank options. Support UPI/cards/netbanking through compliant provider-hosted flows; signed webhooks; idempotency; refunds/partial refunds where supported; settlement reconciliation; pending/failed states; receipt and ledger posting. Never store PAN/CVV. Razorpay Route/marketplace split settlement is optional and requires provider approval, KYC, contract, tax/legal review and school-level settlement design.

## SMS/DLT
Candidates: MSG91, Gupshup, Route Mobile, ValueFirst and approved aggregators. Sender/header, entity, approved templates, DLT IDs, variables, delivery receipts, suppression, retry and provider failover. Validate current TRAI/DLT requirements.

## WhatsApp
Official Meta WhatsApp Business Platform/Cloud API or approved BSPs such as Gupshup, AiSensy, Interakt, Route Mobile, subject to current policies. Opt-in, approved templates/categories, service window, delivery/read callbacks, quality and spend controls. No unofficial WhatsApp Web automation.

## Email/push
Amazon SES, SendGrid, Postmark or equivalent with SPF/DKIM/DMARC, bounce suppression. FCM and APNs with device token lifecycle, preferences, deep links and diagnostics.

## Maps/GPS
Google Maps, Mapbox or HERE; GPS hardware adapters with device registry, heartbeat, telemetry validation, trip assignment, geofence and retention.

## Biometrics
ZKTeco/eSSL and other exact models only after protocol validation. Windows edge agent with authenticated outbound channel, durable queue, duplicate-punch dedupe, clock drift and offline reconciliation. QR/RFID/manual fallback.

## Accounting/banking
TallyPrime through supported documented interface; bank statement imports/reconciliation first. Direct bank APIs only with authorization and contract.

## Learning/government
Google Workspace for Education/Microsoft 365 subject to customer licenses; Meet/Teams/Zoom; evaluate LTI/OneRoster/SCORM/xAPI. UDISE+/board exports only against current official schema. DigiLocker/identity only via authorized partner pathway.

## Wallet and stored value
Initial product shows a ledger of credits, dues, payments and refunds only. Do not hold stored funds or issue prepaid value without specialist RBI/payment legal review.

## Integration hub
Tenant-specific provider registry; secret references in KMS; test connection; webhook inbox; retries/dead-letter/manual replay; spend ledger; provider failover without duplicate sends/charges; contract test matrix.
