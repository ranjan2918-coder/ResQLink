# Data Governance, Privacy & Safety Requirements

- **Consent & Ethics**: Explicit informed consent from all pilot drivers/participants; no unconsented public-road tracking.
- **Data Minimization & PII**: Vehicle registrations and operator IDs encrypted at rest; no identifiable patient/victim medical records stored without clinical authorization.
- **Encryption**: TLS 1.2+ in transit; AES-256 at rest for production databases.
- **Retention & Audit**: Raw telemetry retained for 90 days (configurable); immutable `audit_records` retained per regulatory policy.
- **Safety**: Never activate real emergency-service calls or automated dispatch during unvalidated pilots.
