# Testing, Release and Operations

## Test layers
Unit; real PostgreSQL/RLS integration; API/event/provider contract; E2E with real roles; Flutter Android/iOS physical devices; Windows agent hardware lab; performance/load/soak; security; accessibility; backup/restore and DR.

## Negative tests
Parent cannot change student ID to view another family. Teacher cannot see unassigned classes or health records. Campus admin cannot cross campus. Duplicate payment webhook cannot double-post. Refund cannot exceed capture. Concurrent fee posting cannot duplicate receipt. Rollover cannot duplicate enrolment. Offline attendance cannot duplicate/overwrite corrections. Erasure cannot bypass legal hold. Notification retry cannot duplicate high-impact messages. Failed import cannot partially commit. Revoked session cannot use privileged APIs. Export/files cannot leak tenant data. AI cannot reveal beyond permission or execute arbitrary SQL.

## Release gates
P0 E2E; zero critical/high security findings; tenant isolation; backup restore proven; payment/notification production credentials tested; support/on-call active; legal/privacy review; load test against SLO; app store/Windows signing; migration rollback rehearsal; pilot onboarding and exit playbooks.

## Runbooks
Payment incident; SMS outage; WhatsApp template rejection; email reputation; push delivery; biometric agent offline; GPS outage; database failover; queue backlog; storage outage; tenant leak; account compromise; data export/erasure; mobile rollback.
