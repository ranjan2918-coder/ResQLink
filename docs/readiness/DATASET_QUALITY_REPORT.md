# Dataset Quality Report (Prototype & Audit Pipeline)

## 1. Audit Tooling
Implemented [audit_dataset.py](file:///c:/Users/mitran/Downloads/HyperSense/backend/scripts/audit_dataset.py) to evaluate CSV sensor sequences for:
- Missing required columns (`timestamp`, `ax`, `ay`, `az`, `gx`, `gy`, `gz`, `label`)
- Missing/empty cell values
- Non-monotonic timestamps
- Class distribution & imbalance

## 2. Current Findings
- **Existing Repository Data**: 100% synthetic sequences generated for unit/integration testing.
- **Real-World Data**: None ingested yet; `audit_dataset.py` is ready to audit external CSVs (e.g., UAH-DriveSet exports) before any model training or threshold tuning.
