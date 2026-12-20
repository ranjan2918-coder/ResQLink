# ResQNet – Backend Readiness & Software Architecture Assessment

> **Document Scope**: Technical architecture assessment of the existing ResQNet frontend prototype (`c:\Users\mitran\Downloads\HyperSense`).  
> **Status**: Frontend-only demonstration prototype. No backend, hardware, ML, or live emergency-service integration exists.

---

## 1. Current Architecture Overview

ResQNet is a client-side Single-Page Application (SPA) built with **React 19**, **TypeScript**, **Vite**, **Tailwind CSS v4**, **React Router**, **Recharts**, **Leaflet + OpenStreetMap**, and **Lucide React**.

### Directory Structure
- `src/App.tsx`: Configures `BrowserRouter` and `ResQNetProvider` with 7 routes (`/`, `/incidents`, `/map`, `/analytics`, `/vehicles`, `/history`, `/settings`).
- `src/layouts/DashboardLayout.tsx`: Persistent collapsible sidebar, top header with global search, notification center, and simulation trigger.
- `src/context/ResQNetContext.tsx`: Centralized React Context managing `incidents`, `vehicles`, `settings`, `notifications`, and `localStorage` persistence (`resqnet_sim_*_v2` keys).
- `src/types/resqnet.ts`: Core TypeScript interfaces (`Incident`, `VehicleDevice`, `OperatorSettings`, `IncidentNotification`, `TelemetryEvidence`, `IncidentTimelineEntry`, `InvestigationNote`).
- `src/data/mockData.ts`: Initial seeded demonstration records for Indian cities (Bengaluru, Mumbai, Delhi NCR, Hyderabad, Pune, Chennai).
- `src/features/`: Domain modules for `incidents/simulationEngine.ts`, `incidents/IncidentDetailPanel.tsx`, `analytics/analyticsEngine.ts`, and `maps/geoUtils.ts`.
- `src/pages/`: 7 operational views (`OverviewPage`, `LiveIncidentsPage`, `IncidentMapPage`, `DetectionAnalyticsPage`, `VehiclesDevicesPage`, `IncidentHistoryPage`, `SettingsPage`).

---

## 2. Existing Implementation Assessment

- **Routing & Navigation**: All 7 routes work cleanly with client-side navigation and fallback redirect (`* -> /`).
- **State Synchronization**: `ResQNetContext` serves as the single source of truth; actions in Live Incidents, Vehicles & Devices, Incident History, and the Simulation Modal propagate immediately across all views.
- **Incident Lifecycle**: Enforces a 7-state machine (`DETECTED`, `AWAITING_VERIFICATION`, `UNDER_REVIEW`, `VERIFIED`, `FALSE_POSITIVE`, `ESCALATED`, `RESOLVED`) via `isValidTransition` in `simulationEngine.ts`.
- **Persistence**: Uses `localStorage` with `try/catch` and array-type validation in `loadFromStorage` to recover from corrupted JSON.

---

## 3. Frontend Limitations (Prototype vs. Production)

| Area | Current Prototype Implementation | Production System Requirement |
| :--- | :--- | :--- |
| **Data Storage** | Browser `localStorage` (`resqnet_sim_*_v2`) | Centralized relational/time-series database (e.g., PostgreSQL + TimescaleDB) with ACID transactions. |
| **Telemetry & Simulation** | Client-side `generateScenarioData()` in `simulationEngine.ts` | MQTT/HTTP ingestion pipeline receiving signed binary/JSON packets from physical IoT units. |
| **Authentication & RBAC** | Mock operator profile in `SettingsPage.tsx` (`OP-IND-042`) | OAuth2 / OIDC / JWT authentication with server-enforced Role-Based Access Control (RBAC). |
| **Incident Detection** | Deterministic scenario profiles in TypeScript | Dedicated server-side or edge ML/heuristic detection service with versioned models. |
| **Analytics** | Client-side aggregation over in-memory arrays | Server-side OLAP / materialized views / scheduled aggregation jobs. |
| **Device Communication** | Simulated `runDeviceHealthCheck` / `simulateDeviceConnectivityLoss` | Bidirectional IoT broker (MQTT) with heartbeat monitoring and dead-letter queues. |
| **Emergency Escalation** | `ESCALATED` status badge + timeline log | Audited integration with PSAP / emergency dispatch APIs or SMS/voice gateways (with fallback). |

---

## 4. Proposed Core Data Models

### Incident
- `incident_id` (UUID, PK), `vehicle_id` (FK), `device_id` (FK), `event_type`, `detection_confidence` (0–100), `severity`, `lifecycle_status`, `latitude`, `longitude`, `gps_accuracy`, `detected_at`, `verified_at`, `resolved_at`.
- **Missing fields needed for production**: `idempotency_key` (duplicate prevention), `assigned_operator_id` (FK), `escalation_reference_id`, `model_version`, `created_at`, `updated_at`.

### Vehicle
- `vehicle_id` (UUID, PK), `vehicle_type`, `registration_reference`, `associated_device_id` (FK), `registration_status`.
- **Missing fields**: `organization_id` (multi-tenancy), `emergency_contact_encrypted` (PII).

### Device
- `device_id` (UUID, PK), `vehicle_id` (FK), `battery_level`, `sensor_status` (JSONB), `connectivity_status`, `last_seen_at`, `firmware_version`.
- **Missing fields**: `device_public_key` / `auth_token_hash`, `sim_iccid`, `hardware_revision`.

### Telemetry Event
- `telemetry_id` (UUID, PK), `device_id` (FK), `timestamp` (UTC), `acceleration_x/y/z`, `gyroscope_x/y/z`, `gps_speed`, `latitude`, `longitude`.
- **Missing fields**: `sequence_number` (ordering/offline buffer replay), `hdop` / `satellites_count`.

### Audit Record
- `audit_id` (UUID, PK), `incident_id` (FK), `action`, `previous_value`, `new_value`, `operator_id` (FK), `timestamp`.
- **Missing fields**: `ip_address`, `user_agent`, `cryptographic_hash` (tamper-evidence).

---

## 5. Proposed Backend Architecture

1. **API Gateway / BFF**: TLS termination, rate limiting, JWT validation, REST + WebSocket endpoints.
2. **Auth & RBAC Service**: Issues short-lived JWTs, enforces `Administrator`, `Emergency Operator`, `Analyst`, and `Viewer` permissions.
3. **Device Ingestion Service**: High-throughput MQTT/HTTPS endpoint validating device signatures and pushing raw telemetry to a message queue.
4. **Telemetry Processing & Detection Service**: Consumes queued telemetry, applies windowed crash-detection algorithms, and emits `CrashCandidate` events.
5. **Incident Management Service**: Manages the 7-state lifecycle, enforces valid transitions, and writes immutable audit records.
6. **Notification & Escalation Service**: Pushes real-time WebSocket alerts to operators and handles external escalation webhooks with retry/dead-letter handling.
7. **Geospatial Service**: PostGIS queries for proximity, clustering, and geofencing.
8. **Database & Observability**: PostgreSQL + PostGIS (core entities/audit), TimescaleDB (telemetry), Prometheus/Grafana + structured JSON logs.

---

## 6. Critical Data Flows

```
[Crash Detection]
Vehicle IMU/GNSS -> Ingestion (MQTT/HTTPS) -> Schema & Auth Validation -> Message Queue
  -> Detection Service -> Incident Created (DETECTED / AWAITING_VERIFICATION) -> WebSocket Alert

[Incident Verification]
Operator opens Incident -> Inspects Telemetry & Reasoning -> Submits Decision (VERIFIED / FALSE_POSITIVE)
  -> Incident Service validates transition -> Appends Immutable Audit Record -> Updates UI

[Device Connectivity]
Device Heartbeat (every 30s) -> Ingestion -> Updates last_seen_at
  -> Background Monitor detects timeout -> Marks Device OFFLINE -> Emits Connectivity Warning

[Emergency Escalation]
VERIFIED / Critical Incident -> Operator triggers Escalation -> Escalation Policy check
  -> External Dispatch Webhook (with Retry) -> Acknowledgement logged -> Response Tracking
```

> **Note**: Automatic detection (`DETECTED` / `AWAITING_VERIFICATION`) is strictly separated from human verification (`VERIFIED`) and emergency escalation (`ESCALATED`).

---

## 7. Reliability & Safety Requirements

- **Offline Event Buffering**: IoT devices must buffer telemetry in flash/ring-buffer during cellular blackouts and replay with original UTC timestamps upon reconnection.
- **Duplicate Event Prevention**: Enforce `idempotency_key` (`device_id + event_timestamp_ms`) at ingestion.
- **Timestamp Synchronization**: Devices must sync via NTP/GNSS; server records both `device_timestamp` and `ingested_at`.
- **GPS Uncertainty**: Store `gps_accuracy` and `is_stale` flags; never display stale coordinates as live fixes.
- **Audit Integrity**: Append-only `audit_records` table (no `UPDATE`/`DELETE` permissions for application roles).
- **Escalation Failures**: Implement exponential backoff retries and surface explicit `ESCALATION_FAILED` alerts to operators; never guarantee 100% external delivery.

---

## 8. Recommended Technology Stack (Student PoC / Low-Cost)

| Layer | Recommended Option | Justification |
| :--- | :--- | :--- |
| **Backend Framework** | **FastAPI (Python)** or **Node.js (Fastify/Express)** | FastAPI offers native Pydantic validation and easy integration with Python ML/signal-processing libraries. |
| **Database** | **PostgreSQL + PostGIS** (Supabase / Neon free tier) | Handles relational incidents, JSONB telemetry, and geospatial queries in one DB. |
| **Real-Time** | **WebSockets** (built into FastAPI / Socket.IO) | Low-latency push of new incidents and status updates to the React command center. |
| **Message Queue** | **Redis Streams** or **RabbitMQ** | Lightweight buffering between ingestion and detection workers. |
| **Authentication** | **Supabase Auth** or **Auth0 / Clerk** (free tier) | Avoids rolling custom password/JWT security. |
| **Deployment** | **Render / Railway / Fly.io** (Backend) + **Vercel** (Frontend) | Low-cost, zero-ops container hosting. |

---

## 9. Risks & Unresolved Technical Decisions

1. **Detection Model Ownership**: Whether crash inference runs on the edge (ESP32/STM32) or server-side (cloud worker) is unresolved.
2. **External Dispatch Protocol**: Real PSAP/ambulance integration requires regional API agreements and legal compliance.
3. **Cellular Connectivity Gaps**: Rural highway dead zones require clear operator UX for stale/offline states.
4. **PII & Data Retention**: Vehicle registrations and GPS histories require encryption at rest and retention policies.

---

## 10. Prioritized Implementation Roadmap

1. **Phase 1 (Core Backend & Auth)**: Set up PostgreSQL + PostGIS, FastAPI, JWT auth, and REST CRUD for Incidents, Vehicles, and Devices.
2. **Phase 2 (Real-Time & Audit)**: Add WebSocket broadcasting and immutable `audit_records` persistence.
3. **Phase 3 (IoT Ingestion)**: Deploy MQTT/HTTPS ingestion endpoint with idempotency and offline-buffer replay.
4. **Phase 4 (Detection & Escalation)**: Integrate validated crash-detection pipeline and external notification/escalation webhooks.
