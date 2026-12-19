# CampusOS — Deployment Readiness & Pre-GA Gate Checklist

- **Audit Date:** `2026-12-19`
- **Production Verdict:** **NOT YET GA-LIVE** (Software platform, security remediation, migrations `0001`–`0020`, `206` domain tables, Web ERP, Super Admin, `4` primary Android Flutter apps, and `.NET 10` Edge Agent source are ready locally. Production rollout requires the explicit external gates below.)

## Mandatory Pre-Production Gates

1. **External Vendor Credentials (`INT-001`..`INT-012`)**
   - Payment gateways (`Razorpay`, `Cashfree`, `PayU`, `PhonePe`, `BillDesk`), TRAI DLT SMS (`MSG91`/`Gupshup`/etc.), WhatsApp Business BSP, Email (`SES`/`SendGrid`/`Postmark`), Push (`FCM`/`APNs`), Maps/GPS, S3/MinIO object storage, Google/Microsoft/Zoom OAuth, and Valkey/Redis cluster URL.
2. **Payment & Regulatory Compliance Sign-Off**
   - Complete legal, KYC, and RBI/NPCI review before enabling marketplace split settlements (`Razorpay Route`), recurring UPI/NACH e-mandates, or any stored-value wallet.
   - Obtain Indian DPDP Act legal counsel sign-off and CA review of GST invoices, fee reversals, and statutory PF/ESI/PT/TDS payroll registers.
3. **Production Environment Configuration**
   - Set `NODE_ENV=production` (automatically disables sandbox payment endpoints and Swagger `/api/docs`).
   - Supply KMS-managed `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `FIELD_ENCRYPTION_KEY_B64`, `COOKIE_SECRET`, `DLR_WEBHOOK_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, and restrict `TRUST_PROXY` to known load-balancer CIDRs.
   - Run `apps/api/src/database/bootstrap-super-admin.ts` with strong env-supplied credentials and immediately enroll TOTP MFA on `/security`.
4. **Cross-Platform Runners & Hardware Lab**
   - Compile, sign, and test `apps/edge-agent/` on a `.NET 10 LTS` Windows runner against physical `ZKTeco`/`eSSL` terminals and customer `TallyPrime` hosts.
   - Generate and validate iOS runners/IPAs on a macOS/Xcode runner; sign release Android AABs with production keystores and certificate pinning.
5. **Independent Verification**
   - Run third-party penetration test, k6 load/soak tests against production-sized infrastructure, and multi-region PostgreSQL PITR/failover drill.
   - Verify automated backups and immutable audit-event retention schedules.
