from datetime import datetime, timedelta, timezone

from tests.test_api import client, setup_database  # noqa: F401
from tests.test_signal_processing import _ingest_sequence


def test_end_to_end_high_impact_detection_api():
    t0 = datetime(2026, 12, 18, 13, 0, 0, tzinfo=timezone.utc)
    _ingest_sequence(
        "DET-HI",
        [
            {"ax": -0.5, "az": 1.0, "gx": 5.0, "speed": 70.0, "dt_ms": 0},
            {"ax": -11.5, "ay": 2.5, "az": 2.0, "gx": 95.0, "speed": 10.0, "dt_ms": 100},
            {"ax": -3.5, "az": 1.0, "gx": 60.0, "speed": 0.0, "dt_ms": 200},
        ],
        t0,
    )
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

    det_res = client.post(f"/api/v1/detections/evaluate/{feat_id}")
    assert det_res.status_code == 201
    det = det_res.json()
    assert det["classification"] == "HIGH_IMPACT_COLLISION_CANDIDATE"
    assert det["is_crash_candidate"] is True
    assert det["evidence_score"] >= 75
    assert det["algorithm_version"] == "rule-adaptive-v1.1.0"

    # Verify retrieval
    get_res = client.get(f"/api/v1/detections/{det['detection_id']}")
    assert get_res.status_code == 200
    list_res = client.get("/api/v1/devices/DEV-TEST-1/detections")
    assert list_res.status_code == 200
    assert list_res.json()["total"] == 1


def test_negative_cases_normal_and_road_impact():
    t0 = datetime(2026, 12, 18, 14, 0, 0, tzinfo=timezone.utc)
    _ingest_sequence(
        "DET-NORM",
        [{"ax": 0.1, "ay": 0.2, "az": 1.0, "speed": 42.0, "dt_ms": i * 100} for i in range(3)],
        t0,
    )
    feat_id = client.post(
        "/api/v1/features/process-window",
        json={
            "device_id": "DEV-TEST-1",
            "window_start": t0.isoformat(),
            "window_end": (t0 + timedelta(milliseconds=200)).isoformat(),
        },
    ).json()["feature_id"]

    det = client.post(f"/api/v1/detections/evaluate/{feat_id}").json()
    assert det["classification"] == "NORMAL_MOVEMENT"
    assert det["is_crash_candidate"] is False


def test_uncertain_on_saturated_short_window():
    t0 = datetime(2026, 12, 18, 15, 0, 0, tzinfo=timezone.utc)
    _ingest_sequence(
        "DET-SAT",
        [{"ax": 49.0, "dt_ms": 0}, {"ax": 1.0, "dt_ms": 100}],
        t0,
    )
    feat_id = client.post(
        "/api/v1/features/process-window",
        json={
            "device_id": "DEV-TEST-1",
            "window_start": t0.isoformat(),
            "window_end": (t0 + timedelta(milliseconds=100)).isoformat(),
        },
    ).json()["feature_id"]

    det = client.post(f"/api/v1/detections/evaluate/{feat_id}").json()
    assert det["classification"] == "UNCERTAIN"
    assert det["is_crash_candidate"] is False
    assert "Sensor saturation" in det["data_quality_warnings"]
