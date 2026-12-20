# ResQLink

**Smart Crash Detection & Emergency Response Coordination Platform**

ResQLink (built on the ResQNet platform foundation) is a full-stack road safety prototype that connects simulated vehicle collision alerts, control-room verification, live geospatial mapping, medical triage, ambulance navigation, and hospital trauma readiness in a single coordinated workflow.

> **Prototype Disclaimer:** This is a demonstration software prototype using simulated telemetry, demo authentication, and local sample registries. It is **not** connected to live emergency services (PSAPs), live hospital bed feeds, or live traffic APIs. See [VALIDATION_REPORT.md](VALIDATION_REPORT.md) and [ARCHITECTURE_ASSESSMENT.md](ARCHITECTURE_ASSESSMENT.md) for full readiness details.

---

## Key Capabilities

- **Role-Based Workspaces (`/` -> `/roles` -> `/login/:role`):**
  - **Admin / Control Room (`/overview`):** Live KPIs, 7-day incident trends, severity distribution, and full platform access.
  - **Emergency Operator (`/incidents`, `/map`, `/medical`):** Human-in-the-loop incident queue with 3-axis IMU/GNSS waveforms, detection reasoning, 7-state lifecycle transitions (`DETECTED` -> `AWAITING_VERIFICATION` -> `UNDER_REVIEW` -> `VERIFIED` / `FALSE_POSITIVE` -> `ESCALATED` -> `RESOLVED`), and immutable audit timelines.
  - **Live Incident Map (`/map`):** Interactive Leaflet + OpenStreetMap view with marker clustering, GPS accuracy indicators, response posts, and heatmap mode.
  - **Medical Triage & Hospital Matching (`/medical`):** Injury requirement selection and hospital capability ranking.
  - **Ambulance Driver (`/ambulance`):** Mobile-first large-target interface (`Accept Assignment`, `Start Navigation`, `Arrived at Scene`, `Patient Picked Up`, `Road Blocked`, `Arrived at Hospital`) with text-to-speech (`Read Aloud`).
  - **Hospital Staff (`/hospital`):** Incoming ambulance alerts and trauma-bay readiness actions (`Acknowledge Incoming`, `Trauma Bay Ready`, `Patient Handover Complete`).
  - **Analytics, Fleet & Audit History (`/analytics`, `/vehicles`, `/history`, `/settings`):** Precision/recall/false-positive analytics, device battery & connectivity monitoring, and searchable incident history.
- **Bilingual Accessibility:** Instant English (`EN`) and Tamil (`தமிழ்`) interface switching with browser speech synthesis support.
- **FastAPI Backend (`/api/v1`):** REST endpoints for vehicles, devices, incidents, audit logs, idempotent event ingestion, windowed signal processing, rule-based crash detection (`backend/app/services/crash_detector.py`), and medical/ambulance workflow APIs.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Recharts, Leaflet + OpenStreetMap, Lucide React ([package.json](package.json))
- **Backend:** FastAPI, SQLAlchemy 2, Pydantic, Alembic, Uvicorn, SQLite (default local dev) / PostgreSQL ([backend/requirements.txt](backend/requirements.txt))

---

## Project Structure

```text
ResQLink/
├── backend/
│   ├── app/
│   │   ├── api/            # FastAPI routes (/api/v1)
│   │   ├── core/           # Config & SQLAlchemy database setup
│   │   ├── models/         # Domain ORM models
│   │   ├── schemas/        # Pydantic request/response schemas
│   │   ├── services/       # Signal processing, crash detection, lifecycle, medical matching
│   │   ├── main.py         # FastAPI application entrypoint
│   │   └── seed.py         # Demo database seed script
│   ├── scripts/            # Dataset audit & standardization scripts
│   └── tests/              # Pytest suite (37 tests)
├── src/
│   ├── api/                # Backend API client (resqnetApi.ts)
│   ├── components/         # Shared badges & simulation modal
│   ├── context/            # ResQNetContext & AuthLanguageContext
│   ├── features/           # Incident detail panel, simulation engine, analytics, geoUtils
│   ├── i18n/               # English & Tamil translations
│   ├── layouts/            # DashboardLayout
│   └── pages/              # Landing, role login, and dashboard pages
├── demo/                   # Recorded demo videos & timed voiceover script
├── docs/readiness/         # Pilot, dataset, privacy, and validation plans
├── ARCHITECTURE_ASSESSMENT.md
└── VALIDATION_REPORT.md
```

---

## Local Setup & Running

### 1. Backend (FastAPI + SQLite)

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
python -m app.seed
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

- Health check: `http://127.0.0.1:8000/api/v1/health`
- Optional `.env` configuration: see [backend/.env.example](backend/.env.example) (defaults to `sqlite:///./resqnet_dev.db`).

### 2. Frontend (React + Vite)

From the repository root:

```bash
npm install
npm run dev
```

- App URL: `http://localhost:5173`
- Optional `.env` configuration: see [.env.example](.env.example) (defaults to `VITE_API_BASE_URL=http://localhost:8000/api/v1`).

---

## Verification & Tests

### Backend Tests

```bash
cd backend
pytest -v
```

Covers API routes, idempotent event ingestion, signal window feature extraction, crash vs. non-crash classification, offline queue resilience, reliability calibration, escalation, medical matching, and end-to-end workflows (**37 passed**).

### Frontend Lint, Typecheck & Build

```bash
npm run lint
npx tsc -b --noEmit
npm run build
```

---

## Demo Videos

- **Software Demo Video (`02:02`, `1280x720`):** [demo/ResQLink_Demo_Video.mp4](demo/ResQLink_Demo_Video.mp4)
- **Simulation Video:** [demo/Simulation Video.mp4](demo/Simulation%20Video.mp4)
- **Timed 20s / 70s / 30s Voiceover Script:** [demo/VOICEOVER_SCRIPT.md](demo/VOICEOVER_SCRIPT.md)
