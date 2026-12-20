# Controlled Pilot Plan

| Stage | Objective | Permissions & Safety | Exit Criteria |
| :--- | :--- | :--- | :--- |
| **Stage A: Public Dataset Validation** | Benchmark baseline on UAH-DriveSet / NHTSA | Dataset licenses | Documented precision/recall baseline |
| **Stage B: Controlled Sensor Collection** | Collect Indian road driving, braking, pothole, speed-breaker data | Participant consent; normal driving only | >=100 vehicle-hours audited via `audit_dataset.py` |
| **Stage C: Offline Lab Testing** | Replay Stage B + tilt-rig data through ingestion & detection | Lab environment | Zero ingestion/duplicate errors; false-alarm target met |
| **Stage D: Supervised Closed-Course** | Test hard braking & safe fall-rig on closed track | Track permit, safety gear, no live EMS | Verified latency & offline-buffer recovery |
| **Stage E: Limited Observational Pilot** | Shadow-mode monitoring with human operators | Ethics/IRB + fleet approval; **no real EMS dispatch** | Stable 30-day operation |
