# SLO, Backup and Disaster Recovery Planning

Do not invent SLOs without workload data. Define service objectives with design partners and hosting capacity tests.

Track: availability, API p50/p95/p99, error rate, database saturation, queue age, webhook lag, push/SMS delivery, app crash-free sessions, file upload failures and support response.

Backups: encrypted automated DB backups, point-in-time recovery, object versioning/lifecycle, separate credentials/accounts, immutable retention where feasible. Test restore to isolated environment on schedule. Measure RPO/RTO and document evidence. Backups are not complete until restore is tested.

DR: documented regional failover, DNS, secrets, queues, object storage, restore order, data consistency checks, communication and rollback. Perform tabletop and technical drills before GA.
