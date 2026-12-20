from tests.test_api import client, setup_database  # noqa: F401
from app.services.crash_detector import get_bounded_thresholds


def test_device_calibration_versioning_and_rollback_preservation():
    r1 = client.post(
        "/api/v1/devices/DEV-TEST-1/calibration",
        json={
            "accel_offset_x": 0.12,
            "accel_offset_y": -0.05,
            "accel_offset_z": 0.02,
            "mounting_orientation": "tilted_15deg",
            "expected_sampling_hz": 20.0,
            "noise_floor_g": 0.04,
            "provenance": "bench_calibration_v1",
        },
    )
    assert r1.status_code == 201
    assert r1.json()["version"] == 1
    assert r1.json()["is_active"] is True

    r2 = client.post(
        "/api/v1/devices/DEV-TEST-1/calibration",
        json={
            "accel_offset_x": 0.10,
            "mounting_orientation": "tilted_15deg",
            "provenance": "recalibration_v2",
        },
    )
    assert r2.status_code == 201
    assert r2.json()["version"] == 2
    assert r2.json()["is_active"] is True

    history = client.get("/api/v1/devices/DEV-TEST-1/calibration").json()
    assert len(history) == 2
    assert history[0]["version"] == 2 and history[0]["is_active"] is True
    assert history[1]["version"] == 1 and history[1]["is_active"] is False


def test_bounded_adaptive_thresholds_by_vehicle_type():
    car_t = get_bounded_thresholds("Passenger Car")
    moto_t = get_bounded_thresholds("Two-Wheeler")
    assert moto_t.rollover_orientation_deg < car_t.rollover_orientation_deg
    assert moto_t.high_impact_accel_g < car_t.high_impact_accel_g
