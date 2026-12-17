# Security, Privacy and India Readiness — Not Legal Advice

Identity: MFA privileged roles; short-lived access/rotating refresh; session/device revocation; OTP abuse controls; server-side RBAC+ABAC by org/school/campus/class/relationship. Support impersonation must be approved, ticket-bound, time-limited and audited.

Data: TLS; encryption at rest; KMS rotation; selected field encryption; secret manager; private object storage and signed URLs; MIME validation/malware scan; PII classification/minimization; log/trace redaction; break-glass access.

Tenancy: PostgreSQL RLS plus application policy; composite tenant-aware constraints; tests across two organizations/schools/campuses and background jobs, exports, files, webhooks, cache and search.

Children/privacy: data map, purpose, recipient, retention and processors; Indian counsel review of DPDP Act/rules/applicability/commencement; guardian authority and verifiable consent as legally required; notice/version/proof/withdrawal; retention/legal holds; access/correction/erasure; breach response; minimize health/biometric/location data; restrict safeguarding/discipline.

Security: OWASP ASVS/API Top 10; CSRF/XSS/SSRF/SQLi/path traversal; rate limits; secure uploads; webhook replay protection; SBOM/SAST/DAST/secrets; independent penetration test.

Business compliance: GST/SAC reviewed by CA; payment KYC/provider terms; TRAI DLT; WhatsApp opt-in/templates; UDISE/board mappings; payroll/state rules; school agreements, privacy policy, DPA, SLA, subprocessor list and grievance process reviewed by professionals.

Face recognition is excluded from MVP by default. If proposed, require documented necessity, alternatives assessment, privacy impact, legal review, consent/notice, vendor security and strict retention.
