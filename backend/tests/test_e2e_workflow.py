from datetime import datetime, timedelta, timezone

from tests.test_api import TestingSessionLocal, client, setup_database  # noqa: F401
from tests.test_medical_intelligence import _seed_hospitals
from tests.test_signal_processing import _ingest_sequence


def test_full_e2e_motorcycle_collision_to_hospital_arrival():
    _seed_hospitals()
    t0 = datetime(2026, 12, 18, 16, 0, 0, tzinfo=timezone.utc)

    # 1. Ingest controlled motorcycle-fall-like sensor sequence
    _ingest_sequence(
        "E2E-MOTO",
        [
            {"ax": -0.4, "az": 1.0, "gx": 8.0, "speed": 48.0, "dt_ms": 0},
            {"ax": -8.2, "ay": 5.5, "az": 2.5, "gx": 210.0, "speed": 12.0, "dt_ms": 100},
            {"ax": -2.0, "az": 1.0, "gx": 150.0, "speed": 0.0, "dt_ms": 200},
        ],
        t0,
    )

    # 2. Signal Processing & Feature Extraction
    feat_res = client.post(
        "/api/v1/features/process-window",
        json={
            "device_id": "DEV-TEST-1",
            "window_start": t0.isoformat(),
            "window_end": (t0 + timedelta(milliseconds=200)).isoformat(),
        },
    )
    assert feat_res.status_code == 201
    feat_id = feat_res.json()["feature_id"]

    # 3. Crash Detection
    det_res = client.post(f"/api/v1/detections/evaluate/{feat_id}")
    assert det_res.status_code == 201
    assert det_res.json()["is_crash_candidate"] is True

    # 4. Incident Creation & Operator Verification
    inc_id = client.post(
        "/api/v1/incidents",
        json={
            "vehicle_id": "VEH-TEST-1",
            "device_id": "DEV-TEST-1",
            "event_type": "Motorcycle Rollover",
            "detection_confidence": det_res.json()["evidence_score"],
            "severity": "high",
            "latitude": 12.9716,
            "longitude": 77.5946,
        },
    ).json()["incident_id"]

    client.patch(
        f"/api/v1/incidents/{inc_id}/status",
        json={"new_status": "UNDER_REVIEW", "operator_id": "OP-TEST-1", "action": "Reviewing"},
    )
    ver_res = client.patch(
        f"/api/v1/incidents/{inc_id}/status",
        json={"new_status": "VERIFIED", "operator_id": "OP-TEST-1", "action": "Verified"},
    )
    assert ver_res.status_code == 200

    # 5. Medical Assessment & Hospital Matching
    med_res = client.post(
        "/api/v1/medical/assessments",
        json={
            "incident_id": inc_id,
            "operator_id": "OP-TEST-1",
            "injury_categories": ["Head injury"],
            "notes": "Operator-entered triage",
        },
    )
    assert med_res.status_code == 201

    match_res = client.post(
        "/api/v1/medical/match-hospitals",
        json={
            "latitude": 12.9716,
            "longitude": 77.5946,
            "injury_categories": ["Head injury"],
            "radius_km": 50.0,
        },
    )
    assert match_res.status_code == 200
    best_hospital_id = match_res.json()[0]["hospital"]["hospital_id"]
    assert best_hospital_id == "HOSP-TRAUMA"

    # 6. Ambulance Assignment -> Acceptance -> Arrival
    asg_id = client.post(
        "/api/v1/medical/ambulance-assignments",
        json={
            "incident_id": inc_id,
            "hospital_id": best_hospital_id,
            "ambulance_id": "AMB-BLR-01",
        },
    ).json()["assignment_id"]

    for st in ["ACCEPTED", "NAVIGATING", "AT_SCENE", "PATIENT_PICKED_UP", "ARRIVED_HOSPITAL"]:
        r = client.patch(
            f"/api/v1/medical/ambulance-assignments/{asg_id}/status",
            json={"driver_status": st, "destination_confirmed": True},
        )
        assert r.status_code == 200
        assert r.json()["driver_status"] == st

    # 7. Verify Audit Trail
    audit = client.get(f"/api/v1/incidents/{inc_id}/audit").json()
    assert len(audit) == 3  # Created, Under Review, Verified
