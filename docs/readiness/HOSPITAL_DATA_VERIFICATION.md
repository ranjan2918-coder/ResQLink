# Hospital Data Verification Protocol

## 1. Provenance Classification
- **Officially Verified**: Confirmed via MoHFW / State Health Authority registry.
- **Institution-Confirmed**: Directly confirmed by hospital medical director / trauma desk.
- **Publicly Listed (Unverified)**: Sourced from OpenStreetMap/public directories; must be flagged `UNKNOWN` for specialist capabilities.
- **Outdated**: Verification timestamp > 90 days old.

## 2. Periodic Verification Process
Quarterly review of `emergency_dept`, `trauma_care`, `neurosurgery`, `orthopaedics`, `emergency_surgery`, `icu_available`, `blood_bank`, and `ct_mri` with recorded `capability_source` and `last_verified_at`.
