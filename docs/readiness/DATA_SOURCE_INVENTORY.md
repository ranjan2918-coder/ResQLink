# ResQNet Data-Source Inventory

| Component | Current Data Source | Format | Reliability | Validation Status | Replacement Requirement |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Sensor Telemetry** | Synthetic (`simulationEngine.ts`, `pytest` fixtures) | JSON / SQLAlchemy | Controlled synthetic | Synthetic-only | Real-world IMU/GNSS datasets + closed-course pilot |
| **Crash Detection** | Rule-based baseline (`crash_detector.py`) | Python heuristics | Unvalidated on real crashes | Synthetic-only | Labelled public + pilot dataset evaluation |
| **Hospital Registry** | Demo records (`Hospital` table) | SQLAlchemy / JSON | Fictional demo | Unverified | Official MoHFW / state health registry + institutional confirmation |
| **Routing & Travel Time** | Haversine distance + 30 km/h estimate | Python math | Approximate | No live traffic | OSRM / GraphHopper + optional traffic API |
| **Ambulance Assignments** | Simulated (`AmbulanceAssignment`) | SQLAlchemy / JSON | Demo workflow | Unverified | Authorized EMS CAD integration |
| **Operator Triage** | Manual operator input (`MedicalAssessment`) | JSON | Human-entered | Prototype | Clinical protocol alignment |
