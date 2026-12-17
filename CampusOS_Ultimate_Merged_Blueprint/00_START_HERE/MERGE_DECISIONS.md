# Merge Decisions — Earlier Blueprint + Claude Starter

## What Claude added and is retained
1. A concrete, approachable design direction: ink/board-green/chalk/marigold/alert palette and Atkinson Hyperlegible candidate font.
2. Tap-responsive ~200ms motion with reduced-motion support.
3. 48px touch targets, 4.5:1 contrast target, screen-reader labels and text scaling.
4. Explicit operational targets: class of 40 attendance in under 30 seconds; parent fee payment in three steps (validated by usability tests, not guaranteed).
5. Excel import UX with row-level errors and dry-run.
6. Offline attendance queue, airplane-mode tests and durable retry.
7. Parent account with multiple children.
8. SMS fallback and delivery-state diagnostics.
9. Append-only finance ledger, integer minor units and idempotent offline client IDs.
10. Payment webhook signature verification and daily settlement reconciliation.
11. Razorpay Route / marketplace split-settlement investigation.
12. Wallet caution: show credit/dues ledger only; do not hold stored value without legal/provider review.
13. Explicit customer-pain hypotheses labelled as assumptions, not fake customer evidence.
14. A small clickable HTML prototype, retained and upgraded as a multi-screen design reference.

## What the previous CampusOS blueprint contributed and is retained
- Much broader functional scope across school ERP, SIS, LMS, finance, HR, transport, operations, AI, SaaS administration and integrations.
- Multi-vendor Indian and international benchmark.
- Four Flutter apps, Next.js web consoles and optional Windows agent.
- Organization → School → Campus → Academic Year hierarchy.
- RLS, RBAC/ABAC, audit, privacy lifecycle, retention, erasure and legal hold.
- Full workflow catalogue, database domain model, API/event design, test and release gates.
- 20-phase implementation plan, business launch plan, operational runbooks and tracker workbook.

## Architecture decisions made in this merged pack
- Flutter is one monorepo with four independently buildable app targets, not four duplicated repos. Parent and Student remain separate app targets because their workflows and privacy needs differ; a family account may link multiple children.
- Complex school admin and Super Admin remain Next.js web applications. Flutter Web is not the default for table-heavy ERP workflows; run a measured prototype only if there is a strong product reason.
- NestJS modular monolith first; do not create microservices prematurely.
- Payment split settlement is a capability to evaluate, not a presumed legal or provider entitlement. Confirm provider marketplace product, merchant onboarding, KYC, settlement, refunds, chargebacks, GST and contract terms.
- “Wallet” initially means a ledger display of credits, dues and transactions. Do not store customer funds or create a prepaid instrument without specialist legal/regulatory review.
- Face recognition attendance is NOT in the default MVP. Consider only after necessity, lawful basis, privacy impact, alternatives, vendor security, consent/notice, retention and legal review. Prefer QR/RFID/biometric device integrations first where justified.
- Telugu, Hindi and English are first-class localization targets. All UI strings externalized; no text embedded in images.
- Autonomous Antigravity execution proceeds phase by phase after passing gates, but never deploys, sends live customer messages, charges real money or deletes data without explicit user approval.
