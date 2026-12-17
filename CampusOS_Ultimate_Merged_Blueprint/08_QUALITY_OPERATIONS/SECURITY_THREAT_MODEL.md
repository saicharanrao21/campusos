# Security Threat Model — Initial

Assets: student/guardian PII, health/safeguarding records, credentials, school finance/ledger, payment references, location/trip data, documents, tenant config, audit history, integration secrets.

Threat actors: malicious tenant user, compromised parent/staff account, malicious insider/support agent, compromised provider/webhook, attacker exploiting public portal, compromised endpoint/desktop agent.

Trust boundaries: browser/mobile ↔ API; API ↔ PostgreSQL; tenant ↔ tenant; school ↔ campus; platform support ↔ customer tenant; provider ↔ webhook; Windows agent ↔ cloud; storage ↔ signed URL; AI service ↔ permission-filtered data.

Controls: RLS and server policy; MFA/session revocation; CSRF/XSS/SSRF/SQLi; webhook signature/replay; idempotency; least privilege; secret manager; signed URLs; audit immutability; support access approvals; device identity; offline queue encryption; data minimization; rate limits; alerting; backups and restore.

Required abuse cases: IDOR, tenant escape through export/job/cache, stale signed URL, forged webhook, replayed payment, privilege escalation, malicious file, SSRF through document renderer, offline queue tampering, support impersonation abuse, AI prompt injection/data exfiltration.
