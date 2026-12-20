from datetime import datetime, timedelta, timezone

from tests.test_api import client, setup_database  # noqa: F401
from app.services.signal_processing import (
    angular_velocity_magnitude,
    estimate_jerk,
    resultant_acceleration,
    rolling_mean,
)


def _ingest_sequence(prefix: str, samples: list[dict], start_ts: datetime):
    for i, s in enumerate(samples):
        ts = start_ts + timedelta(milliseconds=s.get("dt_ms", i * 100))
        payload = {
            "event_id": f"{prefix}-{i}",
            "device_id": "DEV-TEST-1",
            "vehicle_id": "VEH-TEST-1",
            "event_timestamp": ts.isoformat(),
            "accelerometer_x": s.get("ax", 0.0),
            "accelerometer_y": s.get("ay", 0.0),
            "accelerometer_z": s.get("az", 1.0),
            "gyroscope_x": s.get("gx", 0.0),
            "gyroscope_y": s.get("gy", 0.0),
            "gyroscope_z": s.get("gz", 0.0),
            "gps_latitude": s.get("lat", 12.9716),
            "gps_longitude": s.get("lng", 77.5946),
            "gps_accuracy": s.get("acc", 5.0),
            "gps_speed": s.get("speed", 40.0),
            "battery_level": 90,
            "sensor_status": "Healthy",
            "firmware_version": "v2.4.1-sim",
        }
        r = client.post("/api/v1/events/ingest", json=payload)
        assert r.status_code == 201


def test_math_helpers():
    assert round(resultant_acceleration(3.0, 4.0, 0.0), 4) == 5.0
    assert round(angular_velocity_magnitude(0.0, 6.0, 8.0), 4) == 10.0
    assert rolling_mean([2.0, 4.0, 6.0], window=2) == [2.0, 3.0, 5.0]

    t0 = datetime(2026, 12, 18, 10, 0, 0, tzinfo=timezone.utc)
    # Gap > 1.0s should be skipped by estimate_jerk
    assert estimate_jerk([1.0, 10.0], [t0, t0 + timedelta(seconds=2)]) is None
    assert estimate_jerk([1.0, 6.0], [t0, t0 + timedelta(milliseconds=100)]) == 50.0


def test_stationary_and_hard_braking_windows():
    t0 = datetime(2026, 12, 18, 10, 0, 0, tzinfo=timezone.utc)
    _ingest_sequence(
        "STAT",
        [{"ax": 0.0, "ay": 0.0, "az": 1.0, "speed": 0.0} for _ in range(4)],
        t0,
    )
    res = client.post(
        "/api/v1/features/process-window",
        json={
            "device_id": "DEV-TEST-1",
            "window_start": t0.isoformat(),
            "window_end": (t0 + timedelta(milliseconds=300)).isoformat(),
        },
    )
    assert res.status_code == 201
    feat = res.json()
    assert feat["peak_resultant_accel_g"] == 1.0
    assert feat["impact_duration_ms"] == 0.0
    assert feat["data_quality_status"] == "GOOD"


def test_high_impact_collision_and_motorcycle_rollover():
    t0 = datetime(2026, 12, 18, 11, 0, 0, tzinfo=timezone.utc)
    _ingest_sequence(
        "CRASH",
        [
            {"ax": -0.5, "az": 1.0, "gx": 5.0, "speed": 68.0, "dt_ms": 0},
            {"ax": -11.0, "ay": 3.0, "az": 2.0, "gx": 180.0, "speed": 15.0, "dt_ms": 100},
            {"ax": -4.0, "az": 1.0, "gx": 140.0, "speed": 0.0, "dt_ms": 200},
        ],
        t0,
    )
    res = client.post(
        "/api/v1/features/process-window",
        json={
            "device_id": "DEV-TEST-1",
            "window_start": t0.isoformat(),
            "window_end": (t0 + timedelta(seconds=1)).isoformat(),
            "processing_version": "v1.1.0",
        },
    )
    assert res.status_code == 201
    feat = res.json()
    assert feat["peak_resultant_accel_g"] > 11.0
    assert feat["peak_angular_vel_deg_s"] >= 180.0
    assert feat["speed_change_kmh"] == -68.0
    assert feat["orientation_change_deg"] > 20.0

    # Verify retrieval by feature_id and device_id
    get_res = client.get(f"/api/v1/features/{feat['feature_id']}")
    assert get_res.status_code == 200
    list_res = client.get("/api/v1/devices/DEV-TEST-1/features")
    assert list_res.status_code == 200
    assert list_res.json()["total"] == 1


def test_sensor_saturation_and_gps_inaccuracy_degraded_quality():
    t0 = datetime(2026, 12, 18, 12, 0, 0, tzinfo=timezone.utc)
    _ingest_sequence(
        "SAT",
        [
            {"ax": 49.0, "acc": 45.0, "dt_ms": 0},
            {"ax": 1.0, "acc": 40.0, "dt_ms": 100},
        ],
        t0,
    )
    res = client.post(
        "/api/v1/features/process-window",
        json={
            "device_id": "DEV-TEST-1",
            "window_start": t0.isoformat(),
            "window_end": (t0 + timedelta(milliseconds=300)).isoformat(),
        },
    )
    assert res.status_code == 201
    feat = res.json()
    assert feat["sensor_saturation_flag"] is True
    assert feat["data_quality_status"] == "DEGRADED"
